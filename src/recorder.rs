//! The black box: every reading of the last days, one by one, and for ever the ones around what matters. It
//! is written all the time, because the PC can turn off before anybody knows that something is wrong.

use std::collections::HashSet;
use std::path::{Path, PathBuf};

use crate::json;
use crate::win::{add, append, read, replace};

pub const FOLDER: &str = "detail";
/// Milliseconds of each file.
const DAY: u64 = 86_400_000;
/// How many days are kept whole.
const WHOLE: u64 = 7;
/// How often it goes to the disk when nothing is unusual. Otherwise, at once.
const SOON: u64 = 5_000;
/// Volts from a reading to the next one that are unusual by themselves.
const JUMP: f64 = 6.0;
/// The last line, if the program closed as it should.
const CLOSED: &str = "closed";

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Moment {
    /// Milliseconds since 1970.
    pub at: u64,
    pub input: f64,
    pub output: f64,
    pub load: f64,
    /// Of the battery. Only some of the answers bring it.
    pub battery: Option<f64>,
    /// Not kept before 1.1.
    pub hertz: Option<f64>,
}

impl Moment {
    /// The time goes from the beginning of the day: the file already says which one it is.
    fn text(&self) -> String {
        let one = |v: Option<f64>| v.map(|v| format!("{v:.1}")).unwrap_or_default();
        let (battery, hertz) = (one(self.battery), one(self.hertz));
        format!(
            "{},{:.0},{:.0},{:.0},{battery},{hertz}",
            self.at % DAY,
            self.input,
            self.output,
            self.load
        )
    }

    fn parse(line: &str, day: u64) -> Option<Self> {
        let fields: Vec<&str> = line.split(',').collect();
        let (at, input, output, load, battery, hertz) = match fields[..] {
            [at, input, output, load, battery] => (at, input, output, load, battery, ""),
            [at, input, output, load, battery, hertz] => (at, input, output, load, battery, hertz),
            _ => return None,
        };
        let at = at.parse::<u64>().ok().filter(|at| *at < DAY)?;
        Some(Self {
            at: day * DAY + at,
            input: input.parse().ok()?,
            output: output.parse().ok()?,
            load: load.parse().ok()?,
            battery: battery.parse().ok(),
            hertz: hertz.parse().ok(),
        })
    }

    /// `[ms, input, output, load, battery, hertz]`
    pub fn json(&self) -> String {
        let [battery, hertz] = [self.battery, self.hertz].map(|v| json::number(v, 1));
        format!(
            "[{},{:.0},{:.0},{:.0},{battery},{hertz}]",
            self.at, self.input, self.output, self.load
        )
    }
}

pub struct Recorder {
    dir: PathBuf,
    /// Read, but not on the disk yet.
    waiting: Vec<Moment>,
    last: Option<Moment>,
    /// When it was written for the last time.
    written: u64,
    /// The first moment that is kept.
    since: Option<u64>,
}

impl Recorder {
    /// With the last reading of the time before, if nobody closed the program: the PC may have turned off.
    pub fn load(dir: &Path) -> (Self, Option<Moment>) {
        let mut recorder = Self {
            dir: dir.join(FOLDER),
            waiting: Vec::new(),
            last: None,
            written: 0,
            since: None,
        };
        let _ = std::fs::create_dir_all(&recorder.dir);
        let days = recorder.days();
        let first = days.first().map(|day| recorder.of_day(*day));
        recorder.since = first.and_then(|all| all.first().map(|m| m.at));
        let last = days.last().and_then(|day| {
            let path = recorder.file(*day);
            let end = |line| match line {
                CLOSED => Some(None),
                _ => Moment::parse(line, *day).map(Some),
            };
            let last = read(&path).lines().rev().find_map(end)??;
            append(&path, CLOSED); // it is told once
            Some(last)
        });
        (recorder, last)
    }

    fn file(&self, day: u64) -> PathBuf {
        self.dir.join(format!("{}.csv", day * DAY / 1000))
    }

    fn days(&self) -> Vec<u64> {
        let files = std::fs::read_dir(&self.dir).into_iter().flatten().flatten();
        let mut days: Vec<u64> = files
            .filter_map(|file| Self::day_of(&file.file_name().into_string().ok()?))
            .collect();
        days.sort_unstable();
        days
    }

    /// Every file, with its name.
    pub fn files(&self) -> impl Iterator<Item = (String, String)> {
        let days = self.days().into_iter();
        days.map(|day| {
            let path = self.file(day);
            let name = path.file_name().unwrap_or_default().to_string_lossy();
            (name.into_owned(), read(&path))
        })
    }

    fn of_day(&self, day: u64) -> Vec<Moment> {
        let text = read(&self.file(day));
        let lines = text.lines().filter_map(|line| Moment::parse(line, day));
        lines.collect()
    }

    /// The file of a day, by its name: nothing that comes from outside chooses where it is written.
    fn day_of(name: &str) -> Option<u64> {
        let start: u64 = name.strip_suffix(".csv")?.parse().ok()?;
        let day = start / (DAY / 1000);
        (start == day * (DAY / 1000)).then_some(day)
    }

    /// The readings of another copy that are not here, each file with its name.
    pub fn take(&mut self, name: &str, text: &str) -> std::io::Result<()> {
        let Some(day) = Self::day_of(name) else {
            return Ok(());
        };
        self.write();
        let known: HashSet<u64> = self.of_day(day).iter().map(|m| m.at).collect();
        let new = text.lines().filter_map(|line| Moment::parse(line, day));
        let new: Vec<String> = new
            .filter(|m| !known.contains(&m.at))
            .map(|m| m.text())
            .collect();
        if !new.is_empty() {
            // If nobody writes there any more, that is how it ends.
            add(&self.file(day), &format!("{}\n{CLOSED}", new.join("\n")))?;
        }
        self.since = self.days().first().map_or(self.since, |first| {
            self.of_day(*first).iter().map(|m| m.at).min()
        });
        Ok(())
    }

    /// `unusual`: something is going on. Tells whether another day began.
    pub fn add(&mut self, now: Moment, unusual: bool) -> bool {
        let jump = |last: Moment| (last.input - now.input).abs() >= JUMP;
        let another = self.last.is_some_and(|last| last.at / DAY != now.at / DAY);
        if another {
            self.write();
        }
        self.waiting.push(now);
        let soon = now.at.abs_diff(self.written) < SOON;
        if unusual || !soon || self.last.is_some_and(jump) {
            self.write();
        }
        self.last = Some(now);
        self.since = self.since.or(self.last.map(|m| m.at));
        another
    }

    /// Leaves on the disk what is only in memory.
    pub fn write(&mut self) {
        let (Some(first), Some(last)) = (self.waiting.first(), self.waiting.last()) else {
            return;
        };
        let lines: Vec<String> = self.waiting.iter().map(Moment::text).collect();
        append(&self.file(first.at / DAY), &lines.join("\n"));
        self.written = last.at;
        self.waiting.clear();
    }

    pub fn close(&mut self) {
        self.write();
        if let Some(last) = self.last.take() {
            append(&self.file(last.at / DAY), CLOSED);
        }
    }

    pub fn since(&self) -> Option<u64> {
        self.since
    }

    /// What there is between two moments, both included.
    pub fn read(&self, from: u64, to: u64) -> Vec<Moment> {
        let mut days = self.days();
        days.retain(|day| (from / DAY..=to / DAY).contains(day));
        let written = days.into_iter().flat_map(|day| self.of_day(day));
        let all = written.chain(self.waiting.iter().copied());
        let mut found: Vec<Moment> = all.filter(|m| (from..=to).contains(&m.at)).collect();
        found.sort_by_key(|m| m.at); // the clock can be set back
        found
    }

    /// Of the old days, leaves only what is inside of one of those times.
    pub fn tidy(&self, now: u64, keep: &[(u64, u64)]) {
        for day in self.days() {
            if day + WHOLE >= now / DAY {
                break;
            }
            let (path, all) = (self.file(day), self.of_day(day));
            let matters = |m: &&Moment| keep.iter().any(|(from, to)| (*from..=*to).contains(&m.at));
            let kept: String = all
                .iter()
                .filter(matters)
                .map(|m| m.text() + "\n")
                .collect();
            let _ = if kept.is_empty() {
                std::fs::remove_file(path)
            } else if kept.lines().count() < all.len() {
                replace(&path, &kept)
            } else {
                Ok(())
            };
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn folder(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("voltscope-box-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        dir
    }

    fn moment(at: u64, input: f64) -> Moment {
        Moment {
            at,
            input,
            output: 220.0,
            load: 20.0,
            battery: at.is_multiple_of(2_000).then_some(13.7),
            hertz: (at > 1_000).then_some(49.7),
        }
    }

    #[test]
    fn it_tells_the_last_thing_that_was_seen_if_nobody_closed_it() {
        let dir = folder("last");
        let (mut recorder, before) = Recorder::load(&dir);
        assert_eq!(before, None);
        for second in 0..10 {
            recorder.add(moment(second * 1000, 220.0), false);
        }
        recorder.add(moment(10_000, 190.0), false); // it falls, so it is written at once
        drop(recorder);
        let (recorder, before) = Recorder::load(&dir);
        assert_eq!(before, Some(moment(10_000, 190.0)));
        assert_eq!(recorder.read(0, DAY).len(), 11);
        // Once.
        assert_eq!(Recorder::load(&dir).1, None);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn closing_it_leaves_nothing_to_tell_and_loses_nothing() {
        let dir = folder("closed");
        let (mut recorder, _) = Recorder::load(&dir);
        let all: Vec<Moment> = (1..4)
            .map(|s| moment(DAY - 2_000 + s * 1000, 220.0))
            .collect();
        let another: Vec<bool> = all.iter().map(|m| recorder.add(*m, false)).collect();
        assert_eq!(another, [false, true, false]);
        assert_eq!(recorder.read(0, 2 * DAY), all); // what is not on the disk yet, too
        recorder.close();
        let (recorder, before) = Recorder::load(&dir);
        assert_eq!((before, recorder.since()), (None, Some(DAY - 1_000)));
        assert_eq!(recorder.read(0, 2 * DAY), all);
        assert_eq!(recorder.read(DAY, DAY), all[1..2]);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_line_that_was_cut_short_does_not_hide_the_one_before() {
        let dir = folder("short");
        let (mut recorder, _) = Recorder::load(&dir);
        recorder.add(moment(1_000, 204.0), true);
        let path = recorder.file(0);
        let mut bytes = std::fs::read(&path).unwrap();
        bytes.extend(b"2000,20\0\0\0");
        std::fs::write(&path, bytes).unwrap();
        assert_eq!(Recorder::load(&dir).1, Some(moment(1_000, 204.0)));
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn of_the_old_days_only_what_matters_stays() {
        let dir = folder("tidy");
        let (mut recorder, _) = Recorder::load(&dir);
        for day in 0..10 {
            for second in 0..10 {
                recorder.add(moment(day * DAY + second * 1000, 220.0), false);
            }
        }
        recorder.close();
        let keep = [(DAY + 3_000, DAY + 5_000)];
        for _ in 0..2 {
            recorder.tidy(9 * DAY, &keep);
            assert_eq!(recorder.days(), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
            assert_eq!(recorder.read(0, 2 * DAY - 1).len(), 3);
            assert_eq!(recorder.read(2 * DAY, 3 * DAY - 1).len(), 10);
        }
        std::fs::remove_dir_all(dir).unwrap();
    }
}
