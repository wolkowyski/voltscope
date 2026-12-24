//! When to say something next to the clock, and what. Few and useful: an outage at once, the rest only
//! if it lasts, and never the same thing again and again.

use crate::answer::Reading;
use crate::events::{Event, Kind, MAINS};
use crate::say;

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
        Kind::Boost | Kind::Trim | Kind::Load => Some(10_000),
        Kind::Low | Kind::High => Some(30_000),
        Kind::Silent => Some(120_000),
        Kind::Glitch | Kind::Died => None,
    }
}

/// Its place in `config::TOPICS`.
pub fn topic(kind: Kind) -> usize {
    match kind {
        Kind::Outage | Kind::Off | Kind::Died => 0,
        Kind::Low | Kind::High | Kind::Glitch => 1,
        Kind::Boost | Kind::Trim => 2,
        Kind::Silent => 3,
        Kind::Load => 4,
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

/// The PC turned off without closing anything, so many milliseconds ago. `volts`: the last ones that came in.
pub fn sudden(volts: f64, ago: u64) -> Notice {
    let long = duration(ago);
    let title = say!(
        "La PC se apagó de forma repentina",
        "The PC turned off suddenly"
    );
    let text = if volts < MAINS {
        say!(
            "Ocurrió hace {long}, durante un corte de energía.",
            "It was {long} ago, during an outage."
        )
    } else {
        say!(
            "Ocurrió hace {long}. El UPS no registró un corte: su última lectura fue de {volts:.0} V.",
            "It was {long} ago. The UPS saw no outage: its last reading was {volts:.0} V."
        )
    };
    Notice { title, text }
}

impl Notices {
    /// What to say about something that is happening, with the last reading.
    pub fn going_on(&mut self, now: u64, event: &Event, r: Option<&Reading>) -> Option<Notice> {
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
        let corrected = |does: String| {
            let Some(r) = r else { return String::new() };
            let (input, output, by) = (r.input, r.output, (r.output - r.input).abs());
            say!(
                "Entrada de {input:.0} V y salida de {output:.0} V: {does} {by:.0} V, sin usar la batería.",
                "{input:.0} V come in and {output:.0} V go out: {does} {by:.0} V, without using the battery."
            )
        };
        let lasting = || {
            say!(
                "Llegó a {volts:.0} V y continúa así desde hace más de 30 segundos.",
                "It reached {volts:.0} V, and it has been like this for over 30 seconds."
            )
        };
        let (title, text) = match event.kind {
            Kind::Outage => (
                say!("Corte de energía", "The power went out"),
                say!(
                    "El UPS pasó a la batería. Guarda tu trabajo.",
                    "The UPS is on its battery. Save what you are doing."
                ),
            ),
            Kind::Off => (
                say!("El UPS apagó sus tomas", "The UPS turned its outlets off"),
                say!(
                    "Hay energía, pero sus salidas quedaron sin tensión.",
                    "There is power, but its outlets have no voltage."
                ),
            ),
            Kind::Low => (say!("Tensión baja", "Low voltage"), lasting()),
            Kind::High => (say!("Tensión alta", "High voltage"), lasting()),
            Kind::Boost => (
                say!(
                    "El UPS está elevando la tensión",
                    "The UPS is raising the voltage"
                ),
                corrected(say!("suma", "it adds")),
            ),
            Kind::Trim => (
                say!(
                    "El UPS está reduciendo la tensión",
                    "The UPS is lowering the voltage"
                ),
                corrected(say!("resta", "it takes away")),
            ),
            Kind::Load => (
                say!(
                    "Carga cerca del límite del UPS",
                    "You are close to the limit of the UPS"
                ),
                say!(
                    "El consumo ronda el {volts:.0} % de su capacidad. En un corte puede no ser suficiente.",
                    "You use about {volts:.0} % of what it can give. In an outage it may not stand it."
                ),
            ),
            Kind::Glitch | Kind::Died | Kind::Silent => (
                say!("El UPS no responde", "The UPS does not answer"),
                say!(
                    "No envía datos desde hace 2 minutos. Revisa el cable USB.",
                    "It has sent no data for 2 minutes. Check the USB cable."
                ),
            ),
        };
        Some(Notice { title, text })
    }

    /// Only for what was told when it began, and that somebody is waiting for.
    pub fn ended(&self, event: &Event) -> Option<Notice> {
        let same =
            |(kind, start, _): &(Kind, u64, u64)| (*kind, *start) == (event.kind, event.start);
        self.told.iter().find(|told| same(told))?;
        let title = match event.kind {
            Kind::Outage => say!("Volvió la energía", "The power is back"),
            Kind::Off => say!(
                "Las tomas tienen tensión otra vez",
                "The outlets have voltage again"
            ),
            Kind::Silent => say!("El UPS volvió a responder", "The UPS answers again"),
            Kind::Low | Kind::High => say!(
                "La tensión volvió a la normalidad",
                "The voltage is back to normal"
            ),
            Kind::Boost | Kind::Trim | Kind::Load | Kind::Glitch | Kind::Died => return None,
        };
        let long = duration(event.end?.saturating_sub(event.start));
        let text = say!("Duró {long}.", "It lasted {long}.");
        Some(Notice { title, text })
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
        assert!(
            notices
                .going_on(1_000, &event("outage", 1_000), None)
                .is_some()
        );
        let low = event("low", 1_000);
        assert_eq!(notices.going_on(30_000, &low, None), None);
        assert!(
            notices
                .going_on(31_000, &low, None)
                .unwrap()
                .text
                .contains("190 V")
        );
        // It was told already, however long it goes on.
        assert_eq!(notices.going_on(40_000, &low, None), None);
        assert_eq!(notices.going_on(9_000_000, &low, None), None);
    }

    #[test]
    fn a_correction_says_how_much() {
        let text = b"\x2f(194.0 194.0 222.0 000 50.0 13.7 25.0 00101000\r";
        let Some(crate::answer::Answer::Status(r)) = crate::answer::parse(text) else {
            panic!("the answer of the UPS while it raises the voltage");
        };
        let (mut notices, boost) = (Notices::default(), event("boost", 0));
        assert_eq!(notices.going_on(9_000, &boost, Some(&r)), None);
        let told = notices.going_on(10_000, &boost, Some(&r)).unwrap().text;
        assert!(
            told.starts_with("Entrada de 194 V y salida de 222 V: suma 28 V"),
            "{told}"
        );
        // Nobody is waiting for it to end.
        let end = Event {
            end: Some(60_000),
            ..boost
        };
        assert_eq!(notices.ended(&end), None);
    }

    #[test]
    fn the_same_thing_again_waits_and_its_end_says_nothing() {
        let mut notices = Notices::default();
        notices
            .going_on(1_000, &event("outage", 1_000), None)
            .unwrap();
        let again = event("outage", 60_000);
        assert_eq!(notices.going_on(60_000, &again, None), None);
        let end = |e: Event| Event {
            end: Some(e.start + 65_000),
            ..e
        };
        assert_eq!(notices.ended(&end(again)), None);
        let told = notices.ended(&end(event("outage", 1_000))).unwrap();
        assert_eq!(told.text, "Duró 1 min 5 s.");
        assert!(
            notices
                .going_on(700_000, &event("outage", 700_000), None)
                .is_some()
        );
    }
}
