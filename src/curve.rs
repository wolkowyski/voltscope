//! What the UPS does at each voltage: how many times each input came out as each output. With it the page
//! draws where it begins to raise the voltage and where it lets it go, which no document tells.

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use crate::json;
use crate::win::replace;

pub const FILE: &str = "curve.csv";

pub struct Curve {
    path: PathBuf,
    /// By the volts at each side: the UPS measures in steps of 2 V, so there are few.
    times: BTreeMap<(u16, u16), u32>,
}

impl Curve {
    pub fn load(dir: &Path) -> Self {
        let path = dir.join(FILE);
        let text = std::fs::read_to_string(&path).unwrap_or_default();
        let times = Self::parse(&text).collect();
        Self { path, times }
    }

    fn parse(text: &str) -> impl Iterator<Item = ((u16, u16), u32)> {
        text.lines().filter_map(|line| {
            let mut fields = line.split(',');
            let volts = (fields.next()?.parse().ok()?, fields.next()?.parse().ok()?);
            Some((volts, fields.next()?.parse().ok()?))
        })
    }

    /// What another copy counted. The bigger of both and not the sum: it may be an older one of this same UPS.
    pub fn take(&mut self, text: &str) -> std::io::Result<()> {
        for (volts, n) in Self::parse(text) {
            let times = self.times.entry(volts).or_default();
            *times = n.max(*times);
        }
        self.write()
    }

    pub fn add(&mut self, input: f64, output: f64) {
        let times = self.times.entry((input as u16, output as u16)).or_default();
        *times = times.saturating_add(1);
    }

    fn write(&self) -> std::io::Result<()> {
        let lines = self.times.iter();
        let lines: String = lines.map(|((i, o), n)| format!("{i},{o},{n}\n")).collect();
        replace(&self.path, &lines)
    }

    pub fn save(&self) {
        let _ = self.write(); // a full disk must not stop the measuring
    }

    /// `[input, output, times]` of each one.
    pub fn json(&self) -> String {
        let each = self.times.iter();
        json::list(each.map(|((i, o), n)| format!("[{i},{o},{n}]")))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn it_goes_on_counting_after_starting_again() {
        let dir = std::env::temp_dir().join(format!("voltscope-curve-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let mut curve = Curve::load(&dir);
        for (input, output) in [(204.0, 204.0), (194.0, 222.0), (194.0, 222.0)] {
            curve.add(input, output);
        }
        curve.save();
        let mut again = Curve::load(&dir);
        again.add(194.0, 222.0);
        assert_eq!(again.json(), "[[194,222,3],[204,204,1]]");
        // A line that makes no sense is left out.
        std::fs::write(dir.join(FILE), "204,204,7\n204,x,1\n\n").unwrap();
        assert_eq!(Curve::load(&dir).json(), "[[204,204,7]]");
        std::fs::remove_dir_all(dir).unwrap();
    }
}
