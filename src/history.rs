//! What is kept on the disk: the voltage in stretches of five minutes, and the events. Both are text
//! files that only grow, about 5 MB per year.

use std::fs::{File, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};

use crate::events::{Event, Kind};
use crate::json;

const VOLTS: &str = "history.csv";
const EVENTS: &str = "events.csv";
/// Seconds of each stretch.
pub const STEP: u64 = 300;
/// The longest that a reading counts for: with more, something was missing.
const LONGEST: u64 = 5_000;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Stretch {
    /// Seconds since 1970, a multiple of `STEP`.
    pub start: u64,
    pub low: f64,
    pub high: f64,
    /// How long it was measured, and the average during that time.
    pub seconds: f64,
    pub average: f64,
}

impl Stretch {
    fn add(&mut self, other: &Self) {
        let seconds = self.seconds + other.seconds;
        if seconds > 0.0 {
            let sum = self.average * self.seconds + other.average * other.seconds;
            self.average = sum / seconds;
        }
        self.seconds = seconds;
        self.low = self.low.min(other.low);
        self.high = self.high.max(other.high);
    }

    fn text(&self) -> String {
        let Self {
            start,
            low,
            high,
            seconds,
            average,
        } = self;
        format!("{start},{seconds:.0},{low:.0},{average:.1},{high:.0}")
    }

    fn parse(line: &str) -> Option<Self> {
        let fields: Option<Vec<f64>> = line.split(',').map(|f| f.parse().ok()).collect();
        let &[start, seconds, low, average, high] = &fields?[..] else {
            return None;
        };
        let sane = start >= 0.0 && start % STEP as f64 == 0.0 && low <= high;
        sane.then_some(Self {
            start: start as u64,
            low,
            high,
            seconds,
            average,
        })
    }

    fn json(&self) -> String {
        let Self {
            start,
            low,
            high,
            average,
            ..
        } = self;
        format!("[{start},{low:.0},{average:.1},{high:.0}]")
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

    /// The input at a moment in milliseconds. Outages are events: with their zeros the averages would
    /// mean nothing.
    pub fn add(&mut self, now: u64, volts: f64) {
        let start = now / 1000 / STEP * STEP;
        if self.current.is_some_and(|c| c.start != start) {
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
            low: volts,
            high: volts,
            seconds,
            average: volts,
        };
        match &mut self.current {
            Some(current) => current.add(&reading),
            None => self.current = Some(reading),
        }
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
            history.add(second * 1000, volts);
        }
        history.flush();
        let mut again = History::load(dir.clone());
        again.add(6_000, 230.0);
        again.add(8_000, 230.0);
        again.flush();
        let expected = Stretch {
            start: 0,
            low: 216.0,
            high: 230.0,
            seconds: 6.0,
            average: 223.3,
        };
        assert_eq!(History::load(dir.clone()).volts.len(), 1);
        let found = History::load(dir.clone()).volts[0];
        assert!((found.average - expected.average).abs() < 0.1);
        assert_eq!(
            Stretch {
                average: 223.3,
                ..found
            },
            expected
        );
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn the_stretches_stay_in_order_if_the_clock_is_set_back() {
        let dir = folder("clock");
        let mut history = History::load(dir.clone());
        for start in [600, 900, 300, 600] {
            history.add(start * 1000, 220.0);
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
            history.add(second * 1000, 220.0);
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
