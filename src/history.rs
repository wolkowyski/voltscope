//! What is kept on the disk: the voltage in stretches of five minutes, and the events. Both are text
//! files that only grow, about 6 MB per year.

use std::fs::{File, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};

use crate::events::{Event, Kind, join};
use crate::json;

const VOLTS: &str = "history.csv";
const EVENTS: &str = "events.csv";
/// Seconds of each stretch.
pub const STEP: u64 = 300;
/// The longest that a reading counts for: with more, something was missing.
const LONGEST: u64 = 5_000;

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

    fn text(&self) -> String {
        let Self { low, average, high } = self;
        format!("{low:.0},{average:.1},{high:.0}")
    }

    fn parse(fields: &[f64]) -> Option<Self> {
        let &[low, average, high] = fields else {
            return None;
        };
        (low <= high).then_some(Self { low, average, high })
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Stretch {
    /// Seconds since 1970, a multiple of `STEP`.
    pub start: u64,
    /// How long it was measured.
    pub seconds: f64,
    pub input: Range,
    /// The first version did not keep it.
    pub output: Option<Range>,
    /// How much of the UPS was used, as it says it. Kept since 0.3.
    pub load: Option<Range>,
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
        let more = [
            (&mut self.output, other.output),
            (&mut self.load, other.load),
        ];
        for (own, other) in more {
            match (own, other) {
                (Some(own), Some(other)) => own.add(&other, share),
                (own, other) => *own = own.or(other),
            }
        }
    }

    fn text(&self) -> String {
        let more = [self.output, self.load].into_iter().flatten();
        let more: String = more.map(|range| format!(",{}", range.text())).collect();
        format!(
            "{},{:.0},{}{more}",
            self.start,
            self.seconds,
            self.input.text()
        )
    }

    fn parse(line: &str) -> Option<Self> {
        let fields: Option<Vec<f64>> = line.split(',').map(|f| f.parse().ok()).collect();
        let fields = fields?;
        let (&start, &seconds) = (fields.first()?, fields.get(1)?);
        let ranges: Option<Vec<Range>> = fields.get(2..)?.chunks(3).map(Range::parse).collect();
        let ranges = ranges.filter(|all| (1..=3).contains(&all.len()))?;
        let sane = start >= 0.0 && start % STEP as f64 == 0.0;
        sane.then_some(Self {
            start: start as u64,
            seconds,
            input: ranges[0],
            output: ranges.get(1).copied(),
            load: ranges.get(2).copied(),
        })
    }

    /// `[start, seconds, lowest, average, highest]`, and the same three of the output and of the load if
    /// they are known.
    fn json(&self) -> String {
        format!("[{}]", self.text())
    }
}

pub struct History {
    dir: PathBuf,
    volts: Vec<Stretch>,
    /// The stretch that is not in the file yet, and when its last reading was.
    current: Option<Stretch>,
    last: u64,
    events: Vec<Event>,
}

/// Adds a line and waits until it is on the disk: the power may go at any moment.
fn append(path: &Path, line: &str) {
    let add = || -> std::io::Result<()> {
        let mut file: File = OpenOptions::new().create(true).append(true).open(path)?;
        file.write_all(format!("{line}\n").as_bytes())?;
        file.sync_data()
    };
    let _ = add(); // a full disk must not stop the measuring
}

/// What was being written when the power went can be anything, and may have no end. The next line must
/// not become part of it.
fn read(path: &Path) -> String {
    let bytes = std::fs::read(path).unwrap_or_default();
    if bytes.last().is_some_and(|last| *last != b'\n') {
        append(path, "");
    }
    String::from_utf8_lossy(&bytes).into_owned()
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
        };
        for stretch in volts.lines().filter_map(Stretch::parse) {
            history.keep(stretch);
        }
        for event in events.lines().filter_map(Event::parse) {
            history.put(event);
        }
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

    /// The input, the output and the load at a moment in milliseconds. Outages are events: with their zeros
    /// the averages would mean nothing. Tells whether this began another stretch.
    pub fn add(&mut self, now: u64, input: f64, output: f64, load: f64) -> bool {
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
            input: Range::of(input),
            output: Some(Range::of(output)),
            load: Some(Range::of(load)),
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

    /// Something that began or ended. Only an outage is written as soon as it begins.
    pub fn note(&mut self, event: Event) {
        if event.end.is_some() || event.kind == Kind::Outage {
            append(&self.dir.join(EVENTS), &event.text());
            self.put(event);
        }
    }

    /// The stretches since a moment in seconds, with the current one.
    pub fn volts_json(&self, since: u64) -> String {
        let from = self.volts.partition_point(|s| s.start < since);
        json::list(
            self.volts[from..]
                .iter()
                .chain(&self.current)
                .map(Stretch::json),
        )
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

    #[test]
    fn a_stretch_keeps_its_extremes_and_its_average_after_starting_again() {
        let dir = folder("stretch");
        let mut history = History::load(dir.clone());
        for (second, volts) in [(0, 220.0), (2, 216.0), (4, 224.0)] {
            history.add(second * 1000, volts, volts + 10.0, volts - 200.0);
        }
        history.flush();
        let mut again = History::load(dir.clone());
        again.add(6_000, 230.0, 240.0, 30.0);
        again.add(8_000, 230.0, 240.0, 30.0);
        again.flush();
        let found = History::load(dir.clone()).volts;
        assert_eq!((found.len(), found[0].start, found[0].seconds), (1, 0, 6.0));
        let (output, load) = (found[0].output.unwrap(), found[0].load.unwrap());
        for (range, more) in [(found[0].input, 0.0), (output, 10.0), (load, -200.0)] {
            assert_eq!((range.low - more, range.high - more), (216.0, 230.0));
            assert!((range.average - more - 223.3).abs() < 0.1, "{range:?}");
        }
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn what_the_former_versions_wrote_still_counts() {
        let old = Stretch::parse("300,297,214,225.1,232").unwrap();
        assert_eq!((old.input.average, old.output), (225.1, None));
        assert_eq!(old.text(), "300,297,214,225.1,232");
        for line in [
            "600,3,194,196.0,198,220,222.0,224",
            "600,3,194,196.0,198,220,222.0,224,10,22.4,41",
        ] {
            assert_eq!(Stretch::parse(line).unwrap().text(), line);
        }
        for bad in [
            "",
            "300,297,214,225.1",
            "300,1,2,2,2,5",
            "7,1,2,2,2",
            "300,1,9,9,2",
            "300,1,2,2,2,2,2,2,2,2,2,2,2,2",
        ] {
            assert_eq!(Stretch::parse(bad), None, "{bad:?}");
        }
    }

    #[test]
    fn the_stretches_stay_in_order_if_the_clock_is_set_back() {
        let dir = folder("clock");
        let mut history = History::load(dir.clone());
        for start in [600, 900, 300, 600] {
            history.add(start * 1000, 220.0, 220.0, 10.0);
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
            history.add(second * 1000, 220.0, 220.0, 10.0);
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
