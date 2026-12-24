//! What has a day: the change of the battery and the warranties. They are told once, a month before and when they come.

use windows_sys::Win32::Foundation::SYSTEMTIME;
use windows_sys::Win32::System::SystemInformation::GetLocalTime;

use crate::config::Config;
use crate::notices::Notice;
use crate::say;

/// How long before, in days.
const BEFORE: i64 = 30;

/// Year, month and day of `2027-01-15`, if there is such a day.
pub fn day(text: &str) -> Option<(i64, i64, i64)> {
    let fits = |(i, b): (usize, u8)| match i {
        4 | 7 => b == b'-',
        _ => b.is_ascii_digit(),
    };
    if text.len() != 10 || !text.bytes().enumerate().all(fits) {
        return None;
    }
    let part = |from, to| text[from..to].parse::<i64>().ok();
    let found = (part(0, 4)?, part(5, 7)?, part(8, 10)?);
    let (year, month, day) = found;
    ((1..=12).contains(&month) && (1..=longest(year, month)).contains(&day)).then_some(found)
}

fn longest(year: i64, month: i64) -> i64 {
    match month {
        2 if year % 4 == 0 && (year % 100 != 0 || year % 400 == 0) => 29,
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        _ => 31,
    }
}

/// So many months later. The 31st of a month that is shorter is its last day.
fn later((year, month, day): (i64, i64, i64), months: i64) -> (i64, i64, i64) {
    let all = year * 12 + month - 1 + months;
    let (year, month) = (all.div_euclid(12), all.rem_euclid(12) + 1);
    (year, month, day.min(longest(year, month)))
}

/// Days since 1970, counting the years from March so that the 29th of February is the last one.
fn number((year, month, day): (i64, i64, i64)) -> i64 {
    let year = if month <= 2 { year - 1 } else { year };
    let (era, month) = (year.div_euclid(400), (month + 9) % 12);
    let (year, day) = (year.rem_euclid(400), (153 * month + 2) / 5 + day - 1);
    era * 146_097 + year * 365 + year / 4 - year / 100 + day - 719_468
}

/// The day of today, here.
pub fn today() -> i64 {
    let mut now = SYSTEMTIME::default();
    // SAFETY: it only writes on what it is given.
    unsafe { GetLocalTime(&mut now) };
    number((now.wYear.into(), now.wMonth.into(), now.wDay.into()))
}

/// The minutes that went by since midnight, here.
pub fn minute() -> u32 {
    let mut now = SYSTEMTIME::default();
    // SAFETY: it only writes on what it is given.
    unsafe { GetLocalTime(&mut now) };
    u32::from(now.wHour) * 60 + u32::from(now.wMinute)
}

/// What there is to tell today that was not told yet, with the name to remember it by.
pub fn due(config: &Config, today: i64) -> Option<(String, Notice)> {
    // The newest one is the one of now, wherever it was written.
    let batteries = config.batteries.split('|');
    let battery = batteries.filter_map(|one| day(one.get(..10)?)).max();
    let bought = day(&config.bought);
    let all = [
        ("battery", battery, config.battery_life),
        ("ups_warranty", bought, config.warranty),
        ("battery_warranty", battery, config.battery_warranty),
    ];
    all.into_iter().find_map(|(what, from, months)| {
        let end = later(from?, i64::from(months?));
        let left = number(end) - today;
        let arrived = left <= 0;
        // A warranty that ended is of no use to anybody.
        if left > BEFORE || (arrived && what != "battery") {
            return None;
        }
        let (year, month, day) = end;
        let name = format!(
            "{what} {year}-{month:02}-{day:02}{}",
            if arrived { "" } else { " soon" }
        );
        if config.reminded.split('|').any(|told| told == name) {
            return None;
        }
        let end = say!(
            "{day:02}/{month:02}/{year}",
            "{year}-{month:02}-{day:02}"
        );
        let (title, text) = match what {
            "battery" if arrived => (
                say!("Conviene reemplazar la batería", "It is time to change the battery"),
                say!(
                    "Cumplió su vida útil el {end}. Desde esa fecha puede no responder en un corte.",
                    "It reached the end of its life on {end}. From now on it may not respond in an outage."
                ),
            ),
            "battery" => (
                say!("La batería se acerca al fin de su vida útil", "The battery is about to reach the end of its life"),
                say!("La fecha estimada es el {end}.", "It is on {end}."),
            ),
            "ups_warranty" => (
                say!("Termina la garantía del UPS", "The warranty of the UPS is about to end"),
                say!("Es válida hasta el {end}.", "It is valid until {end}."),
            ),
            _ => (
                say!("Termina la garantía de la batería", "The warranty of the battery is about to end"),
                say!("Es válida hasta el {end}.", "It is valid until {end}."),
            ),
        };
        Some((name, Notice { title, text }))
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn days_that_do_not_exist_are_not_days() {
        assert_eq!(day("2028-02-29"), Some((2028, 2, 29)));
        for bad in [
            "2027-02-29",
            "2027-13-01",
            "2027-00-10",
            "2027-1-15",
            "ayer",
            "",
        ] {
            assert_eq!(day(bad), None, "{bad}");
        }
        assert_eq!(number((1970, 1, 1)), 0);
        assert_eq!(number((2028, 3, 1)) - number((2028, 2, 28)), 2);
        assert_eq!(later((2027, 1, 31), 1), (2027, 2, 28));
        assert_eq!(later((2026, 11, 15), 36), (2029, 11, 15));
    }

    #[test]
    fn each_date_is_told_a_month_before_and_when_it_comes_only_once() {
        let mut config = Config::default()
            .with("batteries=2026-12-24 Ritar|2020-01-01\nbought=2026-12-24\nwarranty=12")
            .unwrap();
        let told = |config: &mut Config, day| {
            let (name, _) = due(config, number(day))?;
            config.reminded = format!("{}|{name}", config.reminded);
            Some(name)
        };
        assert_eq!(told(&mut config, (2027, 11, 1)), None);
        assert_eq!(
            told(&mut config, (2027, 12, 1)).unwrap(),
            "ups_warranty 2027-12-24 soon"
        );
        assert_eq!(told(&mut config, (2027, 12, 2)), None);
        // The three years that a battery lasts, by its manual.
        assert_eq!(
            told(&mut config, (2029, 11, 24)).unwrap(),
            "battery 2029-12-24 soon"
        );
        assert_eq!(
            told(&mut config, (2030, 1, 5)).unwrap(),
            "battery 2029-12-24"
        );
        assert_eq!(told(&mut config, (2030, 6, 1)), None);
        // Another battery begins again.
        config = config.with("batteries=2030-06-01").unwrap();
        assert!(told(&mut config, (2033, 6, 1)).is_some());
    }
}
