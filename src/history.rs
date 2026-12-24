//! What is kept on the disk: the voltage in stretches of five minutes, and the events. Both are text
//! files that only grow, about 6 MB per year.

use std::collections::HashSet;
use std::path::PathBuf;

use crate::events::{Event, Kind, MAINS, join};
use crate::json;
use crate::recorder::Moment;
use crate::win::{add, append, read};

pub const VOLTS: &str = "history.csv";
pub const EVENTS: &str = "events.csv";
/// Seconds of each stretch.
pub const STEP: u64 = 300;
/// The longest that a reading counts for: with more, something was missing.
const LONGEST: u64 = 5_000;
/// An outage is written again when it has lasted one twentieth more than the last time.
const FOLLOWED: u64 = 20;
/// Around what matters, how much is worth seeing reading by reading, in milliseconds.
const AROUND: u64 = 120_000;

/// Between which voltages it was, and the average.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Range {
    pub low: f64,
    pub average: f64,
    pub high: f64,
}

impl Range {
    fn of(volts: f64) -> Self {
        Self {
            low: volts,
            average: volts,
            high: volts,
        }
    }

    /// `share`: how much of the time is the other one.
    fn add(&mut self, other: &Self, share: f64) {
        self.low = self.low.min(other.low);
        self.high = self.high.max(other.high);
        self.average += (other.average - self.average) * share;
    }

    /// The volts of the mains come in steps of 2, and the ones of the battery in tenths.
    fn text(&self, tenths: bool) -> String {
        let Self { low, average, high } = self;
        if tenths {
            format!("{low:.1},{average:.2},{high:.1}")
        } else {
            format!("{low:.0},{average:.1},{high:.0}")
        }
    }

    fn parse(fields: &[f64]) -> Option<Self> {
        let &[low, average, high] = fields else {
            return None;
        };
        (low <= high).then_some(Self { low, average, high })
    }
}

/// What is kept of each stretch besides what came in.
const FIGURES: usize = 4;
/// From here on, their tenths count.
const TENTHS: usize = 2;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Stretch {
    /// Seconds since 1970, a multiple of `STEP`.
    pub start: u64,
    /// How long it was measured.
    pub seconds: f64,
    pub input: Range,
    /// The output, which the first version did not keep; how much of the UPS was used, as it says it, since 0.3; and the
    /// hertz and the volts of the battery, since 1.1.
    pub more: [Option<Range>; FIGURES],
}

impl Stretch {
    fn add(&mut self, other: &Self) {
        let seconds = self.seconds + other.seconds;
        let share = if seconds > 0.0 {
            other.seconds / seconds
        } else {
            0.0
        };
        self.seconds = seconds;
        self.input.add(&other.input, share);
        for (own, other) in self.more.iter_mut().zip(other.more) {
            match (own, other) {
                (Some(own), Some(other)) => own.add(&other, share),
                (own, other) => *own = own.or(other),
            }
        }
    }

    /// `none`: what goes in the place of a figure that is not known, when there are others after it.
    fn written(&self, none: &str) -> String {
        let known = self.more.iter().rposition(Option::is_some);
        let more = self.more.iter().take(known.map_or(0, |last| last + 1));
        let more = more.enumerate().map(|(i, range)| match range {
            Some(range) => format!(",{}", range.text(i >= TENTHS)),
            None => format!(",{none}").repeat(3),
        });
        format!(
            "{},{:.0},{}{}",
            self.start,
            self.seconds,
            self.input.text(false),
            more.collect::<String>()
        )
    }

    fn text(&self) -> String {
        self.written("")
    }

    fn parse(line: &str) -> Option<Self> {
        let fields: Vec<&str> = line.split(',').collect();
        let &[start, seconds, ref ranges @ ..] = &fields[..] else {
            return None;
        };
        let (start, seconds) = (start.parse::<f64>().ok()?, seconds.parse().ok()?);
        let mut input = None;
        let mut more = [None; FIGURES];
        if ranges.len() > 3 * (1 + FIGURES) {
            return None;
        }
        for (i, three) in ranges.chunks(3).enumerate() {
            if i > 0 && three.iter().all(|field| field.is_empty()) && three.len() == 3 {
                continue;
            }
            let three: Option<Vec<f64>> = three.iter().map(|f| f.parse().ok()).collect();
            let range = Some(Range::parse(&three?)?);
            match i {
                0 => input = range,
                _ => more[i - 1] = range,
            }
        }
        let sane = start >= 0.0 && start % STEP as f64 == 0.0;
        sane.then_some(Self {
            start: start as u64,
            seconds,
            input: input?,
            more,
        })
    }

    /// `[start, seconds, lowest, average, highest]`, and the same three of the output, the load, the hertz and the battery
    /// as far as they are known.
    fn json(&self) -> String {
        format!("[{}]", self.written("null"))
    }
}

pub struct History {
    dir: PathBuf,
    volts: Vec<Stretch>,
    /// The stretch that is not in the file yet, and when its last reading was.
    current: Option<Stretch>,
    last: u64,
    events: Vec<Event>,
    /// When the outage that is going on was written for the last time.
    followed: u64,
}

impl History {
    pub fn load(dir: PathBuf) -> Self {
        let (volts, events) = (read(&dir.join(VOLTS)), read(&dir.join(EVENTS)));
        let mut history = Self {
            dir: dir.clone(),
            volts: Vec::new(),
            current: None,
            last: 0,
            events: Vec::new(),
            followed: 0,
        };
        for stretch in volts.lines().filter_map(Stretch::parse) {
            history.keep(stretch);
        }
        for event in events.lines().filter_map(Event::parse) {
            history.put(event);
        }
        history.events.sort_by_key(Event::until); // the ones of another copy were written at the end
        history.events = join(history.events);
        history
    }

    /// Always in order. Starting again within the same five minutes gives two halves of one stretch, and
    /// so does setting the clock back.
    fn keep(&mut self, stretch: Stretch) {
        match self.volts.binary_search_by_key(&stretch.start, |s| s.start) {
            Ok(place) => self.volts[place].add(&stretch),
            Err(place) => self.volts.insert(place, stretch),
        }
    }

    /// The end of an event takes the place of its beginning.
    fn put(&mut self, event: Event) {
        let same = |e: &&mut Event| (e.kind, e.start) == (event.kind, event.start);
        match self.events.iter_mut().rev().find(same) {
            Some(before) => *before = event,
            None => self.events.push(event),
        }
    }

    /// What was read at a moment. Outages are events: with their zeros the averages would mean nothing. Tells whether this
    /// began another stretch.
    pub fn add(&mut self, moment: &Moment) -> bool {
        let now = moment.at;
        let start = now / 1000 / STEP * STEP;
        let another = self.current.is_some_and(|c| c.start != start);
        if another {
            self.flush();
        }
        let passed = now.saturating_sub(self.last);
        let seconds = if passed <= LONGEST {
            passed as f64 / 1000.0
        } else {
            0.0
        };
        self.last = now;
        let reading = Stretch {
            start,
            seconds,
            input: Range::of(moment.input),
            more: [
                Some(moment.output),
                Some(moment.load),
                moment.hertz,
                moment.battery,
            ]
            .map(|figure| figure.map(Range::of)),
        };
        match &mut self.current {
            Some(current) => current.add(&reading),
            None => self.current = Some(reading),
        }
        another
    }

    /// Leaves in the file what is only in memory.
    pub fn flush(&mut self) {
        if let Some(done) = self.current.take() {
            append(&self.dir.join(VOLTS), &done.text());
            self.keep(done);
        }
    }

    /// The five minutes that were going on when the PC turned off, out of the readings that were kept of them.
    pub fn recover(&mut self, readings: &[Moment]) {
        let start = |m: &Moment| m.at / 1000 / STEP * STEP;
        let written = |start| self.volts.binary_search_by_key(&start, |s| s.start).is_ok();
        // An outage leaves its half written.
        if readings.first().is_none_or(|first| written(start(first))) {
            return;
        }
        for m in readings.iter().filter(|m| m.input >= MAINS) {
            self.add(m);
        }
        self.flush();
    }

    /// From when to when was everything that matters for ever, with what led to it and what came after.
    pub fn matters(&self) -> Vec<(u64, u64)> {
        const KINDS: [Kind; 4] = [Kind::Outage, Kind::Off, Kind::Glitch, Kind::Died];
        let all = self.events.iter().filter(|e| KINDS.contains(&e.kind));
        all.map(|e| (e.start.saturating_sub(AROUND), e.until() + AROUND))
            .collect()
    }

    /// What another copy has and this one does not: the stretches and the events that nobody wrote here. What is in both
    /// stays as it is here.
    pub fn take(&mut self, volts: &str, events: &str) -> std::io::Result<()> {
        self.flush();
        let has = |start| self.volts.binary_search_by_key(&start, |s| s.start).is_ok();
        let volts = volts.lines().filter_map(Stretch::parse);
        let volts: Vec<Stretch> = volts.filter(|s| !has(s.start)).collect();
        let known: HashSet<(Kind, u64)> = self.events.iter().map(|e| (e.kind, e.start)).collect();
        let new = |e: &Event| !known.contains(&(e.kind, e.start));
        let events: Vec<Event> = events
            .lines()
            .filter_map(Event::parse)
            .filter(new)
            .collect();
        let files: [(&str, Vec<String>); 2] = [
            (VOLTS, volts.iter().map(Stretch::text).collect()),
            (EVENTS, events.iter().map(Event::text).collect()),
        ];
        for (name, lines) in files.iter().filter(|(_, lines)| !lines.is_empty()) {
            add(&self.dir.join(name), &lines.join("\n"))?;
        }
        volts.into_iter().for_each(|stretch| self.keep(stretch));
        events.into_iter().for_each(|event| self.put(event));
        self.events.sort_by_key(Event::until);
        Ok(())
    }

    /// Something that began or ended. Only an outage is written as soon as it begins, and with it what was
    /// measured until then: the PC may be about to turn off.
    pub fn note(&mut self, event: Event) {
        let outage = event.kind == Kind::Outage;
        if event.end.is_some() || outage {
            append(&self.dir.join(EVENTS), &event.text());
            self.put(event);
        }
        if outage {
            self.flush();
        }
    }

    /// An outage that goes on, with what is known of it so far. If it takes the PC with it, this is all that
    /// will be known of the battery. The longer it lasts, the less often: the file only grows.
    pub fn follow(&mut self, now: u64, outage: &Event) {
        let long = now.saturating_sub(outage.start);
        if now.abs_diff(self.followed) >= long / FOLLOWED {
            append(&self.dir.join(EVENTS), &outage.text());
            self.put(outage.clone());
            self.followed = now;
        }
    }

    /// The stretches that begin from a moment on and before another one, in seconds, with the current one. If half of it
    /// was written already, it is still one.
    pub fn volts_json(&self, from: u64, to: u64) -> String {
        let place = |moment| self.volts.partition_point(|s| s.start < moment);
        let (mut written, mut current) = (
            &self.volts[place(from)..place(to.max(from))],
            self.current.filter(|c| c.start < to),
        );
        if let (Some(current), Some((half, before))) = (&mut current, written.split_last())
            && half.start == current.start
        {
            current.add(half);
            written = before;
        }
        json::list(written.iter().chain(&current).map(Stretch::json))
    }

    pub fn events_json(&self) -> String {
        json::list(self.events.iter().map(Event::json))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn folder(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("voltscope-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn at(at: u64, input: f64, output: f64, load: f64) -> Moment {
        Moment {
            at,
            input,
            output,
            load,
            battery: None,
            hertz: Some(50.0),
        }
    }

    #[test]
    fn a_stretch_keeps_its_extremes_and_its_average_after_starting_again() {
        let dir = folder("stretch");
        let mut history = History::load(dir.clone());
        for (second, volts) in [(0, 220.0), (2, 216.0), (4, 224.0)] {
            history.add(&at(second * 1000, volts, volts + 10.0, volts - 200.0));
        }
        history.flush();
        let mut again = History::load(dir.clone());
        again.add(&at(6_000, 230.0, 240.0, 30.0));
        again.add(&at(8_000, 230.0, 240.0, 30.0));
        again.flush();
        let found = History::load(dir.clone()).volts;
        assert_eq!((found.len(), found[0].start, found[0].seconds), (1, 0, 6.0));
        let [output, load] = [0, 1].map(|i| found[0].more[i].unwrap());
        for (range, more) in [(found[0].input, 0.0), (output, 10.0), (load, -200.0)] {
            assert_eq!((range.low - more, range.high - more), (216.0, 230.0));
            assert!((range.average - more - 223.3).abs() < 0.1, "{range:?}");
        }
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn what_the_former_versions_wrote_still_counts() {
        let old = Stretch::parse("300,297,214,225.1,232").unwrap();
        assert_eq!((old.input.average, old.more), (225.1, [None; 4]));
        assert_eq!(old.text(), "300,297,214,225.1,232");
        for line in [
            "600,3,194,196.0,198,220,222.0,224",
            "600,3,194,196.0,198,220,222.0,224,10,22.4,41",
            "600,3,194,196.0,198,220,222.0,224,10,22.4,41,49.7,49.85,50.0,13.7,13.74,13.8",
            "600,3,194,196.0,198,220,222.0,224,,,,,,,13.7,13.74,13.8",
        ] {
            assert_eq!(Stretch::parse(line).unwrap().text(), line);
        }
        for bad in [
            "",
            "300,297,214,225.1",
            "300,1,2,2,2,5",
            "7,1,2,2,2",
            "300,1,9,9,2",
            "300,1,,,",
            "300,1,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2",
        ] {
            assert_eq!(Stretch::parse(bad), None, "{bad:?}");
        }
    }

    #[test]
    fn the_stretches_stay_in_order_if_the_clock_is_set_back() {
        let dir = folder("clock");
        let mut history = History::load(dir.clone());
        for start in [600, 900, 300, 600] {
            history.add(&at(start * 1000, 220.0, 220.0, 10.0));
        }
        history.flush();
        let starts: Vec<u64> = history.volts.iter().map(|s| s.start).collect();
        assert_eq!(starts, [300, 600, 900]);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn time_without_readings_is_not_measured_time() {
        let dir = folder("gap");
        let mut history = History::load(dir.clone());
        for second in [0, 2, 60, 62] {
            history.add(&at(second * 1000, 220.0, 220.0, 10.0));
        }
        assert_eq!(history.current.unwrap().seconds, 4.0);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn an_outage_survives_the_pc_turning_off_during_it() {
        let dir = folder("outage");
        let outage = Event::parse("outage,1000,,,,").unwrap();
        History::load(dir.clone()).note(outage.clone());
        // The next line was cut short.
        let mut file = std::fs::read(dir.join(EVENTS)).unwrap();
        file.extend(b"low,2000,30\0\0");
        std::fs::write(dir.join(EVENTS), file).unwrap();
        let mut again = History::load(dir.clone());
        assert_eq!(again.events, [outage]);
        let ended = Event::parse("outage,1000,5000,,,").unwrap();
        again.note(ended.clone());
        assert_eq!(History::load(dir.clone()).events, [ended]);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn an_outage_that_takes_the_pc_with_it_leaves_what_was_known() {
        let dir = folder("dies");
        let mut history = History::load(dir.clone());
        history.add(&at(1_000, 170.0, 200.0, 40.0));
        let mut outage = Event::parse("outage,2000,,,,").unwrap();
        history.note(outage.clone());
        for long in (0..600_000).step_by(1_000) {
            outage.curve.push((long, 12.0));
            history.follow(2_000 + long, &outage);
        }
        // Nobody closed it.
        let again = History::load(dir.clone());
        assert_eq!(again.volts[0].input.low, 170.0);
        assert_eq!(again.events.len(), 1);
        let known = again.events[0].curve.last().unwrap().0;
        assert!((570_000..600_000).contains(&known), "{known}");
        // Not once for each reading.
        let lines = std::fs::read_to_string(dir.join(EVENTS)).unwrap();
        assert!(lines.lines().count() < 100);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn the_last_minutes_come_back_out_of_the_readings() {
        let dir = folder("recover");
        let mut history = History::load(dir.clone());
        let reading = |second: u64, input| at((600 + second) * 1000, input, input, 20.0);
        let readings = [reading(0, 210.0), reading(2, 186.0), reading(4, 0.0)];
        history.recover(&readings);
        history.recover(&readings); // they are written already
        let volts = History::load(dir.clone()).volts;
        assert_eq!(
            (volts.len(), volts[0].start, volts[0].seconds),
            (1, 600, 2.0)
        );
        assert_eq!((volts[0].input.low, volts[0].input.high), (186.0, 210.0));
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_stretch_that_is_half_written_is_sent_as_one() {
        let dir = folder("half");
        let mut history = History::load(dir.clone());
        history.add(&at(1_000, 170.0, 200.0, 40.0));
        history.note(Event::parse("outage,2000,,,,").unwrap());
        history.add(&at(9_000, 220.0, 220.0, 10.0));
        let sent = history.volts_json(0, 300);
        assert_eq!(history.volts_json(0, 0), "[]");
        assert_eq!(history.volts_json(300, 0), "[]");
        assert!(
            sent.starts_with("[[0,1,170,") && sent.matches('[').count() == 2,
            "{sent}"
        );
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn only_outages_are_written_before_they_end() {
        let dir = folder("open");
        let mut history = History::load(dir.clone());
        history.note(Event::parse("low,1000,,190.0,,").unwrap());
        assert_eq!(history.events, []);
        history.note(Event::parse("low,1000,4000,190.0,,").unwrap());
        assert_eq!(History::load(dir.clone()).events.len(), 1);
        std::fs::remove_dir_all(dir).unwrap();
    }
}
