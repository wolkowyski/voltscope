//! What the UPS answers. Inside it, the inverter speaks the Megatec protocol that Powercom documents,
//! and its USB chip leaves a copy of the last answer where it can be read. The figures that the chip
//! works out from it are not used: with a damaged answer it reported a load of 165 %, and that there
//! was power when there was none.

/// What turns the load that the UPS says into watts: it grows with the square of the current, and this many amps
/// are its 100 % in a NEO 850 (docs/RESEARCH.md). web/base/sums.js has the same sum.
const FULL_AMPS: f64 = 2.77;
/// Of the power supplies of today.
const FACTOR: f64 = 0.95;

/// Under 1 % the UPS says 0: what there is then, more or less, in percent.
const UNSEEN: f64 = 0.25;

/// What a UPS can give, according to its manual.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Power {
    pub va: f64,
    pub watts: f64,
}
/// The TRV NEO 850, which is where everything was measured.
pub const NEO_850: Power = Power {
    va: 850.0,
    watts: 510.0,
};

const STATUS: usize = 47;
const RATING: usize = 22;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Battery {
    Volts(f64),
    /// From 0 to 100.
    Charge(f64),
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Reading {
    pub input: f64,
    /// The input during the last glitch between two answers, or the same as the input.
    pub fault: f64,
    pub output: f64,
    /// As the UPS says it, which falls short: see `used`.
    pub load: f64,
    pub hertz: f64,
    /// Two kinds of answer take turns, and each one brings one of the figures.
    pub battery: Battery,
    pub temperature: f64,
    pub bits: u8,
}

impl Reading {
    pub const NO_MAINS: u8 = 1 << 7;
    /// Its transformer is raising or lowering the voltage.
    pub const CORRECTS: u8 = 1 << 5;

    /// How much of the watts that the UPS can give are in use, in percent. `gauge`: what a meter said over this.
    pub fn used(&self, gauge: f64, power: Power) -> f64 {
        let load = self.load.max(UNSEEN);
        let amps = FULL_AMPS * (power.va / NEO_850.va) * (load / 100.0).sqrt();
        amps * self.output * FACTOR * gauge / power.watts * 100.0
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Rating {
    pub volts: f64,
    pub amps: f64,
    pub battery: f64,
    pub hertz: f64,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Answer {
    Status(Reading),
    Rating(Rating),
}

/// Whether an answer of that length is a whole one.
pub fn is_whole(length: u8) -> bool {
    matches!(usize::from(length), STATUS | RATING)
}

/// None if it is still arriving, damaged, or anything else that is not exactly as expected.
pub fn parse(mailbox: &[u8]) -> Option<Answer> {
    let (&length, text) = mailbox.split_first()?;
    let length = usize::from(length);
    let text = std::str::from_utf8(text.get(..length)?).ok()?;
    let text = text.strip_suffix('\r')?;
    match length {
        STATUS => status(text.strip_prefix('(')?).map(Answer::Status),
        RATING => rating(text.strip_prefix('#')?).map(Answer::Rating),
        _ => None,
    }
}

/// A number written exactly like the pattern, where each 0 is any digit.
fn figure(text: &str, pattern: &str) -> Option<f64> {
    let fits = |(a, b): (u8, u8)| {
        if b == b'0' {
            a.is_ascii_digit()
        } else {
            a == b
        }
    };
    let same = text.len() == pattern.len() && text.bytes().zip(pattern.bytes()).all(fits);
    same.then(|| text.parse().ok()).flatten()
}

fn status(text: &str) -> Option<Reading> {
    let fields: Vec<&str> = text.split(' ').collect();
    let &[
        input,
        fault,
        output,
        load,
        hertz,
        battery,
        temperature,
        bits,
    ] = &fields[..]
    else {
        return None;
    };
    let volts = |text| figure(text, "000.0");
    let battery = figure(battery, "00.0")
        .map(Battery::Volts)
        .or_else(|| figure(battery, "0000").map(Battery::Charge))?;
    Some(Reading {
        input: volts(input)?,
        fault: volts(fault)?,
        output: volts(output)?,
        load: figure(load, "000")?,
        hertz: figure(hertz, "00.0")?,
        battery,
        temperature: figure(temperature, "00.0")?,
        bits: figure(bits, "00000000").and_then(|_| u8::from_str_radix(bits, 2).ok())?,
    })
}

fn rating(text: &str) -> Option<Rating> {
    let fields: Vec<&str> = text.split(' ').collect();
    let &[volts, amps, battery, hertz] = &fields[..] else {
        return None;
    };
    Some(Rating {
        volts: figure(volts, "000.0")?,
        amps: figure(amps, "000")?,
        battery: figure(battery, "00.00")?,
        hertz: figure(hertz, "00.0")?,
    })
}

/// What `tools/ups_probe.py` recorded of the real UPS, for the tests and to see the page without
/// having to cut the power.
#[cfg(any(test, debug_assertions))]
pub mod recording {
    /// The time of each line in milliseconds and what could be read, or None while the USB was down.
    pub fn read(csv: &str) -> Vec<(u64, Option<Vec<u8>>)> {
        let mut lines = csv.lines();
        let header: Vec<&str> = lines.next().unwrap_or_default().split(',').collect();
        let place = |name| header.iter().position(|field| *field == name).unwrap();
        let (seconds, raw) = (place("seconds"), place("raw"));
        let byte = |pair: &[u8]| u8::from_str_radix(std::str::from_utf8(pair).ok()?, 16).ok();
        lines
            .filter_map(|line| {
                let fields: Vec<&str> = line.split(',').collect();
                let time: f64 = fields.get(seconds)?.parse().ok()?;
                let raw = fields.get(raw)?.as_bytes();
                let bytes: Option<Vec<u8>> = raw.chunks(2).map(byte).collect();
                Some(((time * 1000.0) as u64, bytes.filter(|b| !b.is_empty())))
            })
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Seven reports of seven bytes.
    const SIZE: usize = 49;

    fn mailbox(length: u8, text: &str) -> Vec<u8> {
        let mut bytes = vec![length];
        bytes.extend(text.bytes());
        bytes.resize(SIZE, 0);
        bytes
    }

    #[test]
    fn reads_the_three_kinds_of_answer() {
        let volts = mailbox(47, "(222.0 221.0 220.0 010 49.7 13.8 25.0 10001000\r");
        let expected = Reading {
            input: 222.0,
            fault: 221.0,
            output: 220.0,
            load: 10.0,
            hertz: 49.7,
            battery: Battery::Volts(13.8),
            temperature: 25.0,
            bits: Reading::NO_MAINS | 1 << 3,
        };
        assert_eq!(parse(&volts), Some(Answer::Status(expected)));

        let charge = mailbox(47, "(222.0 222.0 222.0 010 49.7 0096 49.7 00001000\r");
        let Some(Answer::Status(reading)) = parse(&charge) else {
            panic!("the answer with the charge");
        };
        assert_eq!(reading.battery, Battery::Charge(96.0));

        let rating = Rating {
            volts: 220.0,
            amps: 4.0,
            battery: 12.0,
            hertz: 50.0,
        };
        let answer = mailbox(22, "#220.0 004 12.00 50.0\r 49.7 13.8 25.0 00001000");
        assert_eq!(parse(&answer), Some(Answer::Rating(rating)));
    }

    #[test]
    fn what_is_used_is_more_than_the_load_that_it_says() {
        let text = "(233.0 233.0 233.0 015 49.7 13.8 25.0 00001000\r";
        let Some(Answer::Status(r)) = parse(&mailbox(47, text)) else {
            panic!("a reading");
        };
        // 240 W of the 510: what the processor and the graphics card used at that moment, and the rest.
        let used = r.used(1.0, NEO_850);
        assert!((45.0..50.0).contains(&used), "{used}");
        assert_eq!(r.used(1.5, NEO_850), used * 1.5);
        assert_eq!(Reading { output: 0.0, ..r }.used(1.0, NEO_850), 0.0);
        // The same percentage of a smaller one is the same part of what it can give.
        let small = Power {
            va: 650.0,
            watts: 390.0,
        };
        assert!((r.used(1.0, small) - used).abs() < 1e-9);
    }

    #[test]
    fn rejects_what_is_still_arriving_or_damaged() {
        for (length, text) in [
            // Seen in the real one: what has arrived over what was left of the answer before.
            (29, "(222.0 222.0 220.0 010 49.7 13.0 49.7 00001000\r"),
            (0, "#220.0 004 12.00 50.0\r 49.7 13.7 25.0 00001000\r"),
            (47, "(224.\0 224.0 \0 224.0 010 49.7 13.8 25.0 0000100\r"),
            (47, "(222.0 222.0 220.0 010 49.7 13.8 25.0 00001000\n"),
            (47, "(222.0 222.0 220.0 +10 49.7 13.8 25.0 00001000\r"),
            (47, "(222.0 222.0 220.0 010 49.7 13.8 25.0 +0001000\r"),
            (200, "(222.0"),
        ] {
            assert_eq!(parse(&mailbox(length, text)), None, "{text:?}");
        }
        assert_eq!(parse(&[]), None);
    }

    /// While it goes to battery the UPS garbles its own answers. Its USB chip made up an overload and
    /// a load of 165 % with them.
    #[test]
    fn nothing_absurd_comes_out_of_the_recordings() {
        for csv in [
            include_str!("../data/orden-autotest.csv"),
            include_str!("../data/caida-usb-2026-12-23.csv"),
            include_str!("../data/corte-monitor.csv"),
        ] {
            let all = recording::read(csv);
            let readings = all.iter().filter_map(|(_, raw)| parse(raw.as_ref()?));
            let mut count = 0;
            for answer in readings {
                let Answer::Status(r) = answer else { continue };
                count += 1;
                assert!(r.input == 0.0 || (200.0..240.0).contains(&r.input), "{r:?}");
                assert!(r.load <= 20.0, "{r:?}");
                match r.battery {
                    Battery::Volts(v) => assert!((10.0..14.5).contains(&v), "{r:?}"),
                    Battery::Charge(c) => assert!(c <= 100.0, "{r:?}"),
                }
            }
            assert!(count > 10);
        }
    }
}
