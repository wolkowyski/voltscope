//! When to say something next to the clock, and what. Few and useful: an outage at once, the rest only
//! if it lasts, and never the same thing again and again.

use crate::events::{Event, Kind};

/// Between two notices of the same kind.
const QUIET: u64 = 10 * 60_000;

#[derive(Debug, PartialEq)]
pub struct Notice {
    pub title: String,
    pub text: String,
}

/// How long something has to last to be worth it. None for what is never told.
fn patience(kind: Kind) -> Option<u64> {
    match kind {
        Kind::Outage | Kind::Off => Some(0),
        Kind::Low | Kind::High => Some(30_000),
        Kind::Silent => Some(120_000),
        Kind::Glitch => None,
    }
}

#[derive(Default)]
pub struct Notices {
    /// The last event of each kind that was told: when it began, and when it was told.
    told: Vec<(Kind, u64, u64)>,
}

/// "2 min 5 s"
pub fn duration(ms: u64) -> String {
    let seconds = ms.div_ceil(1000);
    match (seconds / 3600, seconds / 60 % 60, seconds % 60) {
        (0, 0, s) => format!("{s} s"),
        (0, m, 0) => format!("{m} min"),
        (0, m, s) => format!("{m} min {s} s"),
        (h, m, _) => format!("{h} h {m} min"),
    }
}

impl Notices {
    /// What to say about something that is happening.
    pub fn going_on(&mut self, now: u64, event: &Event) -> Option<Notice> {
        let long = now.saturating_sub(event.start);
        let enough = |(kind, start, at): &(Kind, u64, u64)| {
            *kind == event.kind && (*start == event.start || now.saturating_sub(*at) < QUIET)
        };
        if patience(event.kind).is_none_or(|p| long < p) || self.told.iter().any(enough) {
            return None;
        }
        self.told.retain(|(kind, ..)| *kind != event.kind);
        self.told.push((event.kind, event.start, now));
        let volts = event.worst.unwrap_or_default();
        let (title, text) = match event.kind {
            Kind::Outage => (
                "Se cortó la luz",
                "El UPS pasó a batería. Guardá lo que estés haciendo.".into(),
            ),
            Kind::Off => (
                "El UPS apagó sus tomas",
                "Hay luz, pero sus salidas quedaron sin tensión.".into(),
            ),
            Kind::Low => (
                "Tensión baja",
                format!("Llegó a {volts:.0} V, y lleva más de 30 segundos así."),
            ),
            Kind::High => (
                "Tensión alta",
                format!("Llegó a {volts:.0} V, y lleva más de 30 segundos así."),
            ),
            _ => (
                "El UPS no contesta",
                "Hace 2 minutos que no manda datos. Revisá el cable USB.".into(),
            ),
        };
        Some(Notice {
            title: title.into(),
            text,
        })
    }

    /// Only for what was told when it began.
    pub fn ended(&self, event: &Event) -> Option<Notice> {
        let same =
            |(kind, start, _): &(Kind, u64, u64)| (*kind, *start) == (event.kind, event.start);
        self.told.iter().find(|told| same(told))?;
        let title = match event.kind {
            Kind::Outage => "Volvió la luz",
            Kind::Off => "Las tomas tienen tensión otra vez",
            Kind::Silent => "El UPS volvió a contestar",
            _ => "La tensión volvió a la normalidad",
        };
        let long = duration(event.end?.saturating_sub(event.start));
        Some(Notice {
            title: title.into(),
            text: format!("Duró {long}."),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn event(kind: &str, start: u64) -> Event {
        Event::parse(&format!("{kind},{start},,190.0,,")).unwrap()
    }

    #[test]
    fn an_outage_is_told_at_once_and_a_low_voltage_only_if_it_lasts() {
        let mut notices = Notices::default();
        assert!(notices.going_on(1_000, &event("outage", 1_000)).is_some());
        let low = event("low", 1_000);
        assert_eq!(notices.going_on(30_000, &low), None);
        assert!(
            notices
                .going_on(31_000, &low)
                .unwrap()
                .text
                .contains("190 V")
        );
        // It was told already, however long it goes on.
        assert_eq!(notices.going_on(40_000, &low), None);
        assert_eq!(notices.going_on(9_000_000, &low), None);
    }

    #[test]
    fn the_same_thing_again_waits_and_its_end_says_nothing() {
        let mut notices = Notices::default();
        notices.going_on(1_000, &event("outage", 1_000)).unwrap();
        let again = event("outage", 60_000);
        assert_eq!(notices.going_on(60_000, &again), None);
        let end = |e: Event| Event {
            end: Some(e.start + 65_000),
            ..e
        };
        assert_eq!(notices.ended(&end(again)), None);
        let told = notices.ended(&end(event("outage", 1_000))).unwrap();
        assert_eq!(told.text, "Duró 1 min 5 s.");
        assert!(
            notices
                .going_on(700_000, &event("outage", 700_000))
                .is_some()
        );
    }
}
