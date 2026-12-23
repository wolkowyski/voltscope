//! What the user chose, in a text file with one `name=value` per line.

use std::fs::File;
use std::io::Write;
use std::path::Path;

use crate::events::Limits;
use crate::json;
use crate::win::random;

const FILE: &str = "config.txt";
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
    pub notices: bool,
    /// The icon of the program next to the clock, instead of the volts.
    pub plain_icon: bool,
    /// What is plugged into each outlet: the one without battery, the one beside it, and the two below.
    pub outlets: [String; OUTLETS],
    /// The key that lets phones in. Without it, nothing outside this PC can connect.
    pub phone: Option<String>,
}

impl Default for Config {
    fn default() -> Self {
        Self {
            limits: USUAL,
            notices: true,
            plain_icon: false,
            outlets: Default::default(),
            phone: None,
        }
    }
}

fn switch(value: &str) -> Result<bool, String> {
    match value {
        "on" => Ok(true),
        "off" => Ok(false),
        _ => Err("Se esperaba on u off.".into()),
    }
}

impl Config {
    fn set(&mut self, name: &str, value: &str) -> Result<(), String> {
        let volts = || {
            value
                .parse::<f64>()
                .map_err(|_| "Eso no es un número.".to_string())
        };
        match name {
            "low" => self.limits.low = volts()?,
            "high" => self.limits.high = volts()?,
            "notices" => self.notices = switch(value)?,
            "plain_icon" => self.plain_icon = switch(value)?,
            "outlets" => {
                let names: Vec<&str> = value.split('|').map(str::trim).collect();
                let short = |name: &&str| name.chars().count() <= LONGEST_NAME;
                if names.len() != OUTLETS || !names.iter().all(short) {
                    return Err(format!(
                        "Cada nombre puede tener hasta {LONGEST_NAME} letras."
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
            _ => {} // from another version
        }
        Ok(())
    }

    /// The same with some changes, or why they cannot be.
    pub fn with(&self, changes: &str) -> Result<Self, String> {
        let mut new = self.clone();
        for (name, value) in changes.lines().filter_map(|line| line.split_once('=')) {
            new.set(name.trim(), value.trim())?;
        }
        let Limits { low, high } = new.limits;
        if !(LOWEST..MIDDLE).contains(&low) {
            return Err(format!(
                "La mínima tiene que estar entre {LOWEST} y {} V.",
                MIDDLE - 1.0
            ));
        }
        if !(high > MIDDLE && high <= HIGHEST) {
            return Err(format!(
                "La máxima tiene que estar entre {} y {HIGHEST} V.",
                MIDDLE + 1.0
            ));
        }
        Ok(new)
    }

    fn entries(&self) -> [(&'static str, String); 6] {
        let switch = |on| if on { "on" } else { "off" }.to_string();
        [
            ("low", self.limits.low.to_string()),
            ("high", self.limits.high.to_string()),
            ("notices", switch(self.notices)),
            ("plain_icon", switch(self.plain_icon)),
            ("outlets", self.outlets.join("|")),
            ("phone", self.phone.clone().unwrap_or_default()),
        ]
    }

    /// A line that makes no sense is left out, and the rest counts.
    pub fn load(dir: &Path) -> Self {
        let text = std::fs::read_to_string(dir.join(FILE)).unwrap_or_default();
        text.lines().fold(Self::default(), |config, line| {
            config.with(line).unwrap_or(config)
        })
    }

    /// Into another file that then takes its place: if the power goes halfway, the old one is whole.
    pub fn save(&self, dir: &Path) -> std::io::Result<()> {
        let lines = self
            .entries()
            .map(|(name, value)| format!("{name}={value}\n"));
        let new = dir.join(FILE).with_extension("new");
        let mut file = File::create(&new)?;
        file.write_all(lines.concat().as_bytes())?;
        file.sync_all()?;
        std::fs::rename(new, dir.join(FILE))
    }

    /// The phones do not get the key: they already have it.
    pub fn for_phones(&self) -> Self {
        Self {
            phone: None,
            ..self.clone()
        }
    }

    pub fn json(&self) -> String {
        let entries = self
            .entries()
            .map(|(k, v)| format!("{}:{}", json::text(k), json::text(&v)));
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
        let changes = "low=205\nhigh=235\nnotices=off\noutlets=Alargue|PC|Monitor 1|";
        let config = Config::default().with(changes).unwrap();
        config.save(&dir).unwrap();
        assert_eq!(Config::load(&dir), config);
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
    fn refuses_limits_that_make_no_sense() {
        for changes in [
            "low=230", "low=100", "high=210", "high=300", "high=NaN", "low=NaN",
        ] {
            assert!(Config::default().with(changes).is_err(), "{changes}");
        }
        assert!(Config::default().with("outlets=a|b").is_err());
    }
}
