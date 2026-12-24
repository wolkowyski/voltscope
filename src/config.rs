//! What the user chose, in a text file with one `name=value` per line.

use std::path::Path;

use crate::answer::{NEO_850, Power};
use crate::events::{Kind, Limits};
use crate::lang::Lang;
use crate::notices::topic;
use crate::win::{random, replace};
use crate::{json, say};

pub const FILE: &str = "config.txt";
/// 220 V ± 8 %: where the ENRE begins to fine the distributors of Buenos Aires (Resolution 538/2025).
const USUAL: Limits = Limits {
    low: 202.0,
    high: 238.0,
};
/// The UPS goes to battery outside of 165 to 275 V, according to its manual.
const LOWEST: f64 = 166.0;
const HIGHEST: f64 = 274.0;
const MIDDLE: f64 = 220.0;
const LONGEST_NAME: usize = 24;
pub const OUTLETS: usize = 4;
/// What there are notices of. The name of each setting begins with `notice_`.
pub const TOPICS: [&str; 5] = ["outage", "range", "correction", "silent", "load"];
/// What a kWh may cost, in any currency.
const DEAREST: f64 = 1e6;
/// How far from the estimate a meter can be before it is a mistake.
const GAUGES: std::ops::RangeInclusive<f64> = 0.4..=2.5;
/// What the UPS that this protocol is used in can give.
const SIZES: std::ops::RangeInclusive<f64> = 100.0..=5000.0;
/// The batteries that the UPS had, each one with the day when it was put in.
const BATTERIES: usize = 8;
const NEW_KEY: &str = "new";
const KEY_LENGTH: usize = 16;
/// 32 letters that are not mistaken for one another, in case the key has to be typed.
const KEY_LETTERS: &[u8; 32] = b"abcdefghijkmnpqrstuvwxyz23456789";

fn new_key() -> String {
    let letter = |byte: u8| char::from(KEY_LETTERS[usize::from(byte % 32)]);
    random::<KEY_LENGTH>().map(letter).iter().collect()
}

#[derive(Clone, Debug, PartialEq)]
pub struct Config {
    pub limits: Limits,
    /// Any notice at all, and which ones, in the order of `TOPICS`.
    pub notices: bool,
    pub topics: [bool; TOPICS.len()],
    /// The icon of the program next to the clock, instead of the volts.
    pub plain_icon: bool,
    /// The small window that stays over everything else.
    pub mini: bool,
    /// What is plugged into each outlet: the one without battery, the one beside it, and the two below.
    pub outlets: [String; OUTLETS],
    /// The key that lets phones in. Without it, nothing outside this PC can connect.
    pub phone: Option<String>,
    /// The welcome was seen already.
    pub welcomed: bool,
    pub lang: Lang,
    /// What one kWh costs.
    pub tariff: Option<f64>,
    /// The watts of a meter over the ones that were worked out at that moment: it corrects the estimate.
    pub gauge: Option<f64>,
    pub power: Power,
    /// `2027-01-15 name`, one after another, with `|` between them.
    pub batteries: String,
}

impl Default for Config {
    fn default() -> Self {
        Self {
            limits: USUAL,
            notices: true,
            topics: [true; TOPICS.len()],
            plain_icon: false,
            mini: false,
            outlets: Default::default(),
            phone: None,
            welcomed: false,
            lang: Lang::default(),
            tariff: None,
            gauge: None,
            power: NEO_850,
            batteries: String::new(),
        }
    }
}

fn switch(value: &str) -> Result<bool, String> {
    match value {
        "on" => Ok(true),
        "off" => Ok(false),
        _ => Err(say!("Se esperaba on u off.", "It has to be on or off.")),
    }
}

/// A number in that range, or why not.
fn number(value: &str, range: std::ops::RangeInclusive<f64>) -> Result<f64, String> {
    let number = value.replace(',', ".").parse::<f64>();
    let number = number.map_err(|_| say!("Eso no es un número.", "That is not a number."))?;
    let (least, most) = (range.start(), range.end());
    range.contains(&number).then_some(number).ok_or_else(|| {
        say!(
            "Tiene que estar entre {least} y {most}.",
            "It has to be between {least} and {most}."
        )
    })
}

/// A day and what is written of it, or why not.
fn battery(text: &str) -> Result<(), String> {
    let (day, name) = text.split_once(' ').unwrap_or((text, ""));
    let fits = |(i, b): (usize, u8)| match i {
        4 | 7 => b == b'-',
        _ => b.is_ascii_digit(),
    };
    let valid = day.len() == 10 && day.bytes().enumerate().all(fits);
    if !valid {
        return Err(say!("Falta el día.", "The day is missing."));
    }
    if name.chars().count() > LONGEST_NAME {
        return Err(say!(
            "El nombre puede tener hasta {LONGEST_NAME} letras.",
            "The name can have up to {LONGEST_NAME} letters."
        ));
    }
    Ok(())
}

impl Config {
    fn set(&mut self, name: &str, value: &str) -> Result<(), String> {
        match name {
            "low" => self.limits.low = number(value, LOWEST..=MIDDLE - 1.0)?,
            "high" => self.limits.high = number(value, MIDDLE + 1.0..=HIGHEST)?,
            "tariff" if value.is_empty() => self.tariff = None,
            "tariff" => self.tariff = Some(number(value, 0.0..=DEAREST)?).filter(|t| *t > 0.0),
            "gauge" if value.is_empty() => self.gauge = None,
            "gauge" => self.gauge = Some(number(value, GAUGES)?),
            "power" => {
                let (va, watts) = value.split_once(',').unwrap_or((value, ""));
                let va = number(va, SIZES)?;
                let watts = number(watts, *SIZES.start()..=va)?;
                self.power = Power { va, watts };
            }
            "batteries" => {
                let all = value.split('|').filter(|one| !one.is_empty());
                let all: Vec<&str> = all.map(str::trim).collect();
                if all.len() > BATTERIES {
                    return Err(say!(
                        "Entran hasta {BATTERIES} baterías.",
                        "There is room for {BATTERIES} batteries."
                    ));
                }
                all.iter().try_for_each(|one| battery(one))?;
                self.batteries = all.join("|");
            }
            "lang" if value == Lang::English.id() => self.lang = Lang::English,
            "lang" => self.lang = Lang::Spanish,
            "notices" => self.notices = switch(value)?,
            "plain_icon" => self.plain_icon = switch(value)?,
            "mini" => self.mini = switch(value)?,
            "welcomed" => self.welcomed = switch(value)?,
            "outlets" => {
                let names: Vec<&str> = value.split('|').map(str::trim).collect();
                let short = |name: &&str| name.chars().count() <= LONGEST_NAME;
                if names.len() != OUTLETS || !names.iter().all(short) {
                    return Err(say!(
                        "Cada nombre puede tener hasta {LONGEST_NAME} letras.",
                        "Each name can have up to {LONGEST_NAME} letters."
                    ));
                }
                self.outlets = std::array::from_fn(|i| names[i].into());
            }
            "phone" if value == NEW_KEY => self.phone = Some(new_key()),
            "phone" => {
                let letters = |b| KEY_LETTERS.contains(&b);
                let valid = value.len() == KEY_LENGTH && value.bytes().all(letters);
                self.phone = valid.then(|| value.into());
            }
            _ => {
                let topic = name.strip_prefix("notice_");
                // Any other name is from another version.
                if let Some(i) = TOPICS.iter().position(|name| Some(*name) == topic) {
                    self.topics[i] = switch(value)?;
                }
            }
        }
        Ok(())
    }

    /// Whether the user wants to hear about it.
    pub fn tells(&self, kind: Kind) -> bool {
        self.notices && self.topics[topic(kind)]
    }

    /// The same with some changes, or why they cannot be.
    pub fn with(&self, changes: &str) -> Result<Self, String> {
        let mut new = self.clone();
        for (name, value) in changes.lines().filter_map(|line| line.split_once('=')) {
            new.set(name.trim(), value.trim())?;
        }
        Ok(new)
    }

    fn entries(&self) -> Vec<(String, String)> {
        let switch = |on| if on { "on" } else { "off" }.to_string();
        let optional = |v: Option<f64>| v.map(|v| v.to_string()).unwrap_or_default();
        let mut all = vec![
            ("low".into(), self.limits.low.to_string()),
            ("high".into(), self.limits.high.to_string()),
            ("notices".into(), switch(self.notices)),
            ("plain_icon".into(), switch(self.plain_icon)),
            ("mini".into(), switch(self.mini)),
            ("outlets".into(), self.outlets.join("|")),
            ("phone".into(), self.phone.clone().unwrap_or_default()),
            ("welcomed".into(), switch(self.welcomed)),
            ("lang".into(), self.lang.id().into()),
            ("tariff".into(), optional(self.tariff)),
            ("gauge".into(), optional(self.gauge)),
            (
                "power".into(),
                format!("{},{}", self.power.va, self.power.watts),
            ),
            ("batteries".into(), self.batteries.clone()),
        ];
        let topics = TOPICS.iter().zip(self.topics);
        all.extend(topics.map(|(name, on)| (format!("notice_{name}"), switch(on))));
        all
    }

    /// A line that makes no sense is left out, and the rest counts.
    pub fn load(dir: &Path) -> Self {
        let text = std::fs::read_to_string(dir.join(FILE)).unwrap_or_default();
        Self::default().with_all(&text)
    }

    /// The same with whatever makes sense of a file.
    pub fn with_all(&self, text: &str) -> Self {
        text.lines().fold(self.clone(), |config, line| {
            config.with(line).unwrap_or(config)
        })
    }

    pub fn text(&self) -> String {
        let lines = self.entries().into_iter();
        lines
            .map(|(name, value)| format!("{name}={value}\n"))
            .collect()
    }

    pub fn save(&self, dir: &Path) -> std::io::Result<()> {
        replace(&dir.join(FILE), &self.text())
    }

    /// The phones do not get the key: they already have it.
    pub fn for_phones(&self) -> Self {
        Self {
            phone: None,
            ..self.clone()
        }
    }

    pub fn json(&self) -> String {
        let entries = self.entries().into_iter();
        let entries: Vec<String> = entries
            .map(|(k, v)| format!("{}:{}", json::text(&k), json::text(&v)))
            .collect();
        format!("{{{}}}", entries.join(","))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn what_is_saved_comes_back() {
        let dir = std::env::temp_dir().join(format!("voltscope-config-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let changes = "low=205\nhigh=235\nmini=on\nnotice_range=off\nwelcomed=on\noutlets=Alargue|PC|Monitor 1|\nlang=en\ntariff=150,5\ngauge=1.12\npower=650,390\nbatteries=2023-05-01 Ritar 7 Ah|2027-01-15";
        let config = Config::default().with(changes).unwrap();
        assert_eq!((config.lang, config.tariff), (Lang::English, Some(150.5)));
        config.save(&dir).unwrap();
        assert_eq!(Config::load(&dir), config);
        assert_eq!(config.topics, [true, false, true, true, true]);
        // One bad line does not spoil the rest.
        std::fs::write(dir.join(FILE), "low=abc\nhigh=240\n").unwrap();
        assert_eq!(
            Config::load(&dir).limits,
            Limits {
                high: 240.0,
                ..USUAL
            }
        );
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn each_key_is_new_and_phones_do_not_get_it() {
        let key = || Config::default().with("phone=new").unwrap().phone.unwrap();
        let first = key();
        assert_ne!(first, key());
        let config = Config::default().with(&format!("phone={first}")).unwrap();
        assert_eq!(config.phone.as_ref(), Some(&first));
        assert!(!config.for_phones().json().contains(&first));
        // Anything else closes the door.
        for off in [
            "phone=",
            "phone=off",
            "phone=ABCDEFGH23456789",
            "phone=short",
        ] {
            assert_eq!(config.with(off).unwrap().phone, None, "{off}");
        }
    }

    #[test]
    fn refuses_numbers_that_make_no_sense() {
        for changes in [
            "low=230",
            "low=100",
            "high=210",
            "high=300",
            "high=NaN",
            "low=NaN",
            "tariff=-1",
            "gauge=0",
            "gauge=x",
            "power=650",
            "power=650,900",
            "batteries=ayer",
            "batteries=2027-1-5 x",
        ] {
            assert!(Config::default().with(changes).is_err(), "{changes}");
        }
        assert!(Config::default().with("outlets=a|b").is_err());
        // Nothing takes them away.
        let config = Config::default().with("tariff=150\ngauge=1.12").unwrap();
        let config = config.with("tariff=\ngauge=").unwrap();
        assert_eq!((config.tariff, config.gauge), (None, None));
    }
}
