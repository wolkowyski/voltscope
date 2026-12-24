//! Decides what is worth writing down: outages, voltage out of range, what the UPS does to correct it,
//! short glitches, and the times when the UPS did not answer, which are not outages.

use crate::answer::{Battery, NEO_850, Power, Reading};
use crate::json;

/// Below this there is no mains, whatever the flags say: with its battery spent, the UPS reported 0 V
/// and mains at the same time.
pub const MAINS: f64 = 50.0;
/// The steps of the UPS. Coming back needs one more, so that a voltage on the edge is one event.
const STEP: f64 = 2.0;
/// Readings in a row that something needs to begin or to end. An outage begins with the first one.
const SURE: u32 = 2;
/// How long the voltage has to be back for a low or a high one to be over: when it wanders around the
/// limit it is one event, not twenty.
pub const CALM: u64 = 120_000;
/// How much of what the UPS can give is worth a warning, in percent. In an outage it turns itself off after a
/// minute with 110 %, according to its manual.
const HEAVY: f64 = 90.0;
const LIGHTER: f64 = 85.0;
/// How different the voltage of a glitch has to be from the usual one.
const GLITCH: f64 = 10.0;
/// How far the output has to be from the input for the UPS to be correcting it, if it does not say so.
const CORRECTED: f64 = 10.0;
/// Two kinds of answer can bring the same glitch, and the end of an outage looks like one.
const SAME: u64 = 10_000;
pub const SILENCE: u64 = 10_000;
/// Points of the battery that an outage keeps: twenty minutes of them.
const CURVE: usize = 400;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Kind {
    Outage,
    Low,
    High,
    Glitch,
    /// The UPS raises the voltage of its outlets, or lowers it.
    Boost,
    Trim,
    /// The UPS turned its outlets off with mains.
    Off,
    /// What is plugged in uses almost all that the UPS can give.
    Load,
    /// The PC turned off without closing anything, and the UPS had said nothing.
    Died,
    Silent,
}

impl Kind {
    pub const ALL: [(&'static str, Self); 10] = [
        ("outage", Self::Outage),
        ("low", Self::Low),
        ("high", Self::High),
        ("glitch", Self::Glitch),
        ("boost", Self::Boost),
        ("trim", Self::Trim),
        ("off", Self::Off),
        ("load", Self::Load),
        ("died", Self::Died),
        ("silent", Self::Silent),
    ];

    pub fn id(self) -> &'static str {
        Self::ALL.iter().find(|(_, kind)| *kind == self).unwrap().0
    }

    fn from_id(id: &str) -> Option<Self> {
        Self::ALL.iter().find(|(name, _)| *name == id).map(|e| e.1)
    }
}

/// Times in milliseconds.
#[derive(Clone, Debug, PartialEq)]
pub struct Event {
    pub kind: Kind,
    pub start: u64,
    /// None while it goes on, and for ever if the PC turned off during it. While nobody is sure that it is
    /// over, since when it seems so.
    pub end: Option<u64>,
    /// The voltage that was furthest from the usual one, the most that the UPS added or took away, how much of
    /// what it can give was used, or the last voltage before the PC turned off.
    pub worst: Option<f64>,
    /// How long the outlets had power during an outage, if they lost it.
    pub held: Option<u64>,
    /// The battery during an outage: how long since it began, and its volts.
    pub curve: Vec<(u64, f64)>,
}

impl Event {
    pub fn new(kind: Kind, start: u64) -> Self {
        Self {
            kind,
            start,
            end: None,
            worst: None,
            held: None,
            curve: Vec::new(),
        }
    }

    /// The last moment that is known of it.
    pub fn until(&self) -> u64 {
        let seen = self.curve.last().map_or(0, |(long, _)| *long);
        self.end.unwrap_or(self.start + seen)
    }

    /// One line of the file.
    pub fn text(&self) -> String {
        let or_empty = |v: Option<String>| v.unwrap_or_default();
        let curve: Vec<String> = self
            .curve
            .iter()
            .map(|(t, v)| format!("{t}:{v:.1}"))
            .collect();
        [
            self.kind.id().into(),
            self.start.to_string(),
            or_empty(self.end.map(|v| v.to_string())),
            or_empty(self.worst.map(|v| format!("{v:.1}"))),
            or_empty(self.held.map(|v| v.to_string())),
            curve.join(" "),
        ]
        .join(",")
    }

    pub fn parse(line: &str) -> Option<Self> {
        let fields: Vec<&str> = line.split(',').collect();
        let &[kind, start, end, worst, held, curve] = &fields[..] else {
            return None;
        };
        fn optional<T: std::str::FromStr>(text: &str) -> Option<Option<T>> {
            if text.is_empty() {
                Some(None)
            } else {
                text.parse().ok().map(Some)
            }
        }
        let point = |text: &str| {
            let (t, v) = text.split_once(':')?;
            Some((t.parse().ok()?, v.parse().ok()?))
        };
        Some(Self {
            kind: Kind::from_id(kind)?,
            start: start.parse().ok()?,
            end: optional(end)?,
            worst: optional(worst)?,
            held: optional(held)?,
            curve: curve.split_whitespace().map(point).collect::<Option<_>>()?,
        })
    }

    pub fn json(&self) -> String {
        let curve = self.curve.iter().map(|(t, v)| format!("[{t},{v:.1}]"));
        format!(
            r#"{{"kind":"{}","start":{},"end":{},"worst":{},"held":{},"curve":{}}}"#,
            self.kind.id(),
            self.start,
            json::number(self.end.map(|v| v as f64), 0),
            json::number(self.worst, 1),
            json::number(self.held.map(|v| v as f64), 0),
            json::list(curve)
        )
    }
}

/// The voltage that counts as normal.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Limits {
    pub low: f64,
    pub high: f64,
}

/// Something that can go on, of one kind at a time, and what may be about to take its place.
#[derive(Default)]
struct Track {
    open: Option<Event>,
    next: Option<Candidate>,
}

struct Candidate {
    kind: Option<Kind>,
    since: u64,
    times: u32,
}

impl Track {
    fn kind(&self) -> Option<Kind> {
        self.open.as_ref().map(|e| e.kind)
    }

    /// A reading says that this is going on, or nothing. It counts after `sure` readings in a row, and
    /// nothing only after `calm` milliseconds. Tells whether what was open ended, or began to seem so.
    fn read(
        &mut self,
        now: u64,
        kind: Option<Kind>,
        (sure, calm): (u32, u64),
        news: &mut Vec<Event>,
    ) -> bool {
        if kind == self.kind() {
            self.next = None;
            if let Some(event) = &mut self.open {
                event.end = None;
            }
            return false;
        }
        let first = match &mut self.open {
            Some(event) if kind.is_none() && event.end.is_none() => {
                event.end = Some(now);
                true
            }
            _ => false,
        };
        let next = self.next.take().filter(|c| c.kind == kind);
        let mut next = next.unwrap_or(Candidate {
            kind,
            since: now,
            times: 0,
        });
        next.times += 1;
        let waits = kind.is_none() && now.saturating_sub(next.since) < calm;
        if next.times < sure || waits {
            self.next = Some(next);
            return first;
        }
        let ended = self.end(next.since);
        self.open = kind.map(|kind| Event::new(kind, next.since));
        let any = ended.is_some();
        news.extend(ended);
        news.extend(self.open.clone());
        any
    }

    /// What was open, as something that is over: since then, or since it began to seem so.
    fn end(&mut self, at: u64) -> Option<Event> {
        self.next = None;
        self.open.take().map(|e| Event {
            end: Some(e.end.unwrap_or(at).max(e.start)),
            ..e
        })
    }
}

/// Low or high voltages in a row, with hardly anything in between, are one.
pub fn join(events: Vec<Event>) -> Vec<Event> {
    let mut joined: Vec<Event> = Vec::with_capacity(events.len());
    for event in events {
        let same = |e: &&mut Event| {
            let gap = e.end.map(|end| event.start.saturating_sub(end));
            e.kind == event.kind && gap.is_some_and(|gap| gap <= CALM)
        };
        let mains =
            |e: &&mut Event| matches!(e.kind, Kind::Low | Kind::High | Kind::Outage | Kind::Silent);
        let last = joined.iter_mut().rev().find(mains).filter(same);
        match (event.kind, last) {
            (Kind::Low | Kind::High, Some(last)) => {
                let low = event.kind == Kind::Low;
                let further = |(a, b): (f64, f64)| if low { a.min(b) } else { a.max(b) };
                last.end = event.end;
                last.worst = last.worst.zip(event.worst).map(further);
            }
            _ => joined.push(event),
        }
    }
    joined
}

#[derive(Default)]
pub struct Watch {
    /// What a meter said of the consumption over what is worked out here, if there was one.
    pub gauge: Option<f64>,
    /// What the UPS can give, if it is not a NEO 850.
    pub power: Option<Power>,
    /// An outage, or a voltage out of range.
    mains: Track,
    /// The UPS raising the voltage, or lowering it.
    correction: Track,
    off: Track,
    load: Track,
    silent: Option<Event>,
    /// The last time that a glitch was seen, or that the mains came back to normal.
    last: Option<u64>,
}

impl Watch {
    /// What is happening now.
    pub fn open(&self) -> impl Iterator<Item = &Event> {
        let tracks = [&self.mains, &self.correction, &self.off, &self.load];
        let [mains, correction, off, load] = tracks.map(|track| &track.open);
        let all = [mains, correction, off, load, &self.silent];
        all.into_iter().flatten()
    }

    /// The same, without what already seems to be over.
    pub fn going_on(&self) -> impl Iterator<Item = &Event> {
        self.open().filter(|e| e.end.is_none())
    }

    /// The outage of now, even if it already seems to be over.
    pub fn outage(&self) -> Option<&Event> {
        let open = self.mains.open.as_ref();
        open.filter(|e| e.kind == Kind::Outage)
    }

    /// What began or ended with this reading. The ones that began have no end.
    pub fn read(&mut self, now: u64, r: &Reading, limits: Limits) -> Vec<Event> {
        let mut news = Vec::new();
        news.extend(self.silent.take().map(|e| Event {
            end: Some(now),
            ..e
        }));
        self.read_mains(now, r, limits, &mut news);
        // In an outage, what turned them off is the battery.
        let outage = self.outage().is_some();
        let off = r.output < MAINS && r.input >= MAINS && !outage;
        let soon = (SURE, 0);
        self.off
            .read(now, off.then_some(Kind::Off), soon, &mut news);
        let correction = correction(r).filter(|_| !outage);
        self.correction.read(now, correction, soon, &mut news);
        let least = self.load.open.as_ref().map_or(HEAVY, |_| LIGHTER);
        let used = r.used(self.gauge.unwrap_or(1.0), self.power.unwrap_or(NEO_850));
        let heavy = (used >= least).then_some(Kind::Load);
        self.load.read(now, heavy, (SURE, CALM), &mut news);
        if let Some(event) = &mut self.load.open {
            event.worst = Some(event.worst.unwrap_or_default().max(used));
        }
        // Not with a reading that says that it is over.
        let open = self.correction.open.as_mut();
        if let Some(event) = open.filter(|e| Some(e.kind) == correction) {
            let by = (r.output - r.input).abs();
            event.worst = Some(event.worst.map_or(by, |worst| worst.max(by)));
        }
        news
    }

    fn classify(&self, r: &Reading, limits: Limits) -> Option<Kind> {
        let margin = |kind| {
            if self.mains.kind() == Some(kind) {
                STEP
            } else {
                0.0
            }
        };
        if r.input < MAINS || r.bits & Reading::NO_MAINS != 0 {
            Some(Kind::Outage)
        } else if r.input < limits.low + margin(Kind::Low) {
            Some(Kind::Low)
        } else if r.input > limits.high - margin(Kind::High) {
            Some(Kind::High)
        } else {
            None
        }
    }

    fn read_mains(&mut self, now: u64, r: &Reading, limits: Limits, news: &mut Vec<Event>) {
        let kind = self.classify(r, limits);
        if kind.is_none() && self.mains.open.as_ref().is_none_or(|e| e.end.is_some()) {
            self.look_for_glitch(now, r, limits, news);
        }
        let sure = if kind == Some(Kind::Outage) { 1 } else { SURE };
        let wanders = matches!(self.mains.kind(), Some(Kind::Low | Kind::High));
        let calm = if wanders { CALM } else { 0 };
        if self.mains.read(now, kind, (sure, calm), news) {
            self.last = Some(now);
        }
        let Some(event) = &mut self.mains.open else {
            return;
        };
        let worst = event.worst.unwrap_or(r.input);
        event.worst = match event.kind {
            Kind::Low => Some(worst.min(r.input)),
            Kind::High => Some(worst.max(r.input)),
            _ => None,
        };
        if event.kind == Kind::Outage {
            let long = now.saturating_sub(event.start); // the clock can be set back
            if r.output < MAINS && event.held.is_none() {
                event.held = Some(long);
            }
            if let Battery::Volts(volts) = r.battery
                && event.curve.len() < CURVE
            {
                event.curve.push((long, volts));
            }
        }
    }

    /// The protocol says that the UPS keeps the voltage of a glitch until it is asked for it.
    fn look_for_glitch(&mut self, now: u64, r: &Reading, limits: Limits, news: &mut Vec<Event>) {
        let out = r.fault < limits.low || r.fault > limits.high;
        if !out || (r.fault - r.input).abs() < GLITCH {
            return;
        }
        // While it goes on saying it, it is the same one.
        let last = self.last.replace(now);
        if last.is_none_or(|last| now.saturating_sub(last) >= SAME) {
            news.push(Event {
                end: Some(now),
                worst: Some(r.fault),
                ..Event::new(Kind::Glitch, now)
            });
        }
    }

    /// Nothing has been read since `last`. An outage goes on until somebody says that it ended; for
    /// the rest nobody knows, so it ends there.
    pub fn silence(&mut self, now: u64, last: u64) -> Vec<Event> {
        if self.silent.is_some() || now.saturating_sub(last) < SILENCE {
            return Vec::new();
        }
        let mut news = self.finish(last, now);
        self.silent = Some(Event::new(Kind::Silent, last));
        news.extend(self.silent.clone());
        news
    }

    /// Ends what is open, except for an outage: a voltage where it was seen for the last time, and a
    /// silence only now.
    pub fn finish(&mut self, last: u64, now: u64) -> Vec<Event> {
        let kept = self.mains.open.take_if(|e| e.kind == Kind::Outage);
        let tracks = [
            &mut self.mains,
            &mut self.correction,
            &mut self.off,
            &mut self.load,
        ];
        let mut ended: Vec<Event> = tracks.into_iter().filter_map(|t| t.end(last)).collect();
        self.mains.open = kept.map(|e| Event { end: None, ..e });
        ended.extend(self.silent.take().map(|e| Event {
            end: Some(now.max(e.start)),
            ..e
        }));
        ended
    }
}

/// Its transformer has one step to raise the voltage and another one to lower it.
fn correction(r: &Reading) -> Option<Kind> {
    let (by, says) = (r.output - r.input, r.bits & Reading::CORRECTS != 0);
    if r.input < MAINS || r.output < MAINS || by.abs() < if says { STEP } else { CORRECTED } {
        None
    } else if by > 0.0 {
        Some(Kind::Boost)
    } else {
        Some(Kind::Trim)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::answer::{Answer, parse, recording};

    const LIMITS: Limits = Limits {
        low: 202.0,
        high: 238.0,
    };

    fn reading(input: f64) -> Reading {
        Reading {
            input,
            fault: input,
            output: 220.0,
            load: 10.0,
            hertz: 49.7,
            battery: Battery::Volts(13.7),
            temperature: 25.0,
            bits: 8,
        }
    }

    /// Reads one after another, a second apart, and gives what ended.
    fn ended(readings: impl IntoIterator<Item = Reading>) -> Vec<Event> {
        let mut watch = Watch::default();
        let all = readings.into_iter().enumerate();
        let news = all.flat_map(|(i, r)| watch.read(i as u64 * 1000, &r, LIMITS));
        news.filter(|e| e.end.is_some()).collect()
    }

    /// The same, without what the UPS does about it: in these readings it always gives 220 V.
    fn ended_in_the_mains(volts: impl IntoIterator<Item = f64>) -> Vec<Event> {
        let mut events = ended(volts.into_iter().map(reading));
        events.retain(|e| !matches!(e.kind, Kind::Boost | Kind::Trim));
        events
    }

    /// Plays a recording of the real UPS as the collector would live it.
    fn play(csv: &str) -> (Vec<Event>, Vec<Event>) {
        let (mut watch, mut last, mut all) = (Watch::default(), 0, Vec::new());
        for (now, raw) in recording::read(csv) {
            if let Some(Answer::Status(r)) = raw.as_deref().and_then(parse) {
                all.extend(watch.read(now, &r, LIMITS));
                last = now;
            } else {
                all.extend(watch.silence(now, last));
            }
        }
        let open = watch.open().cloned().collect();
        (all.into_iter().filter(|e| e.end.is_some()).collect(), open)
    }

    /// The voltage back in its place for as long as it takes to believe it.
    fn calm() -> impl Iterator<Item = f64> {
        std::iter::repeat_n(220.0, CALM as usize / 1000 + 1)
    }

    #[test]
    fn a_low_voltage_needs_two_readings_and_comes_back_with_a_margin() {
        let all = |volts: &[f64]| ended_in_the_mains(volts.iter().copied().chain(calm()));
        assert_eq!(all(&[220.0, 200.0]), []);
        // 202 is already normal, but not enough to say that it is over.
        let events = all(&[220.0, 200.0, 196.0, 202.0, 198.0]);
        assert_eq!(events.len(), 1);
        assert_eq!((events[0].kind, events[0].worst), (Kind::Low, Some(196.0)));
        assert_eq!((events[0].start, events[0].end), (1000, Some(5000)));
    }

    #[test]
    fn a_voltage_that_wanders_around_the_limit_is_one_event() {
        let wanders = [200.0, 200.0, 206.0, 206.0, 206.0, 198.0, 198.0, 208.0];
        let volts = std::iter::repeat_n(wanders, 9).flatten().chain(calm());
        let events = ended_in_the_mains(volts);
        assert_eq!(events.len(), 1);
        // It ended when it came back for good, not when it was believed.
        assert_eq!((events[0].start, events[0].end), (0, Some(71_000)));
        // While nobody knows, it is open, but it is not told as if it went on.
        let mut watch = Watch::default();
        for (i, volts) in [200.0, 200.0, 220.0].into_iter().enumerate() {
            watch.read(i as u64 * 1000, &reading(volts), LIMITS);
        }
        let low = |e: &&Event| e.kind == Kind::Low;
        assert_eq!(watch.open().filter(low).count(), 1);
        assert_eq!(watch.going_on().filter(low).count(), 0);
        // If the power goes meanwhile, the low voltage had ended before.
        let news = watch.read(9_000, &reading(0.0), LIMITS);
        assert_eq!((news[0].kind, news[0].end), (Kind::Low, Some(2_000)));
        assert_eq!(news[1].kind, Kind::Outage);
    }

    #[test]
    fn what_was_written_as_many_events_is_read_as_one() {
        let event = |line: &str| Event::parse(line).unwrap();
        let joined = join(
            [
                "low,1000,9000,198.0,,",
                "boost,2000,8000,28.0,,",
                "low,40000,50000,190.0,,",
                "low,400000,410000,196.0,,",
                "silent,410000,430000,,,",
                "low,430000,440000,196.0,,",
            ]
            .map(event)
            .into(),
        );
        let lows: Vec<_> = joined.iter().filter(|e| e.kind == Kind::Low).collect();
        assert_eq!((joined.len(), lows.len()), (5, 3));
        assert_eq!(
            (lows[0].start, lows[0].end, lows[0].worst),
            (1000, Some(50_000), Some(190.0))
        );
    }

    #[test]
    fn a_heavy_load_is_told_until_there_is_room_again() {
        let load = |load| Reading {
            load,
            ..reading(220.0)
        };
        // What the UPS says is not what is used: with its 70 % there are already 95 % of the 510 W.
        let loads = [40.0, 70.0, 75.0, 61.0].into_iter();
        let after = std::iter::repeat_n(30.0, CALM as usize / 1000 + 1);
        let events = ended(loads.chain(after).map(load));
        assert_eq!(events.len(), 1);
        let worst = events[0].worst.unwrap();
        assert!((97.0..100.0).contains(&worst), "{worst}");
        assert_eq!((events[0].kind, events[0].start), (Kind::Load, 1000));
        assert_eq!(events[0].end, Some(4000)); // with 61 it was not over yet
    }

    #[test]
    fn a_high_voltage_keeps_its_highest() {
        let volts = [220.0, 240.0, 246.0, 242.0].into_iter().chain(calm());
        let events = ended_in_the_mains(volts);
        assert_eq!((events[0].kind, events[0].worst), (Kind::High, Some(246.0)));
    }

    #[test]
    fn one_reading_is_enough_for_an_outage_even_if_the_flags_deny_it() {
        let events = ended([220.0, 0.0, 220.0, 220.0].map(reading));
        assert_eq!(events.len(), 1);
        assert_eq!((events[0].kind, events[0].end), (Kind::Outage, Some(2000)));
        let with_flag = Reading {
            bits: Reading::NO_MAINS,
            ..reading(150.0)
        };
        assert_eq!(
            ended([with_flag, reading(220.0), reading(220.0)])[0].kind,
            Kind::Outage
        );
    }

    #[test]
    fn a_glitch_that_the_ups_kept_counts_once() {
        let glitch = Reading {
            fault: 140.0,
            ..reading(220.0)
        };
        let events = ended([reading(220.0), glitch, glitch, reading(220.0)]);
        assert_eq!(events.len(), 1);
        assert_eq!(
            (events[0].kind, events[0].worst),
            (Kind::Glitch, Some(140.0))
        );
        // Nor if it goes on saying it for a long time.
        assert_eq!(ended([glitch; 60]).len(), 1);
        // What is left of an outage is not another event.
        let after = Reading {
            fault: 0.0,
            ..reading(220.0)
        };
        assert_eq!(
            ended([reading(220.0), reading(0.0), after, after, after]).len(),
            1
        );
    }

    #[test]
    fn a_spent_battery_is_not_the_ups_turning_its_outlets_off() {
        let spent = Reading {
            output: 0.0,
            bits: Reading::NO_MAINS,
            ..reading(150.0)
        };
        let mut watch = Watch::default();
        for t in [0, 1000, 2000] {
            watch.read(t, &spent, LIMITS);
        }
        let open: Vec<Kind> = watch.open().map(|e| e.kind).collect();
        assert_eq!(open, [Kind::Outage]);
    }

    #[test]
    fn a_clock_that_is_set_back_during_an_outage_does_no_harm() {
        let mut watch = Watch::default();
        watch.read(60_000, &reading(0.0), LIMITS);
        watch.read(1_000, &reading(0.0), LIMITS);
        assert_eq!(watch.open().next().unwrap().curve.last(), Some(&(0, 13.7)));
    }

    #[test]
    fn silence_is_not_an_outage_and_does_not_end_one() {
        let mut watch = Watch::default();
        watch.read(0, &reading(0.0), LIMITS);
        assert_eq!(watch.silence(9_000, 0), []);
        watch.silence(11_000, 0);
        let open: Vec<Kind> = watch.open().map(|e| e.kind).collect();
        assert_eq!(open, [Kind::Outage, Kind::Silent]);
        // A low voltage does end where it stopped being seen.
        let mut watch = Watch::default();
        for t in [0, 1000, 2000] {
            watch.read(t, &reading(190.0), LIMITS);
        }
        let news = watch.silence(20_000, 2000);
        assert_eq!((news[0].kind, news[0].end), (Kind::Low, Some(2000)));
    }

    #[test]
    fn the_recorded_outage_is_one_outage() {
        let (ended, open) = play(include_str!("../data/corte-monitor.csv"));
        // Before it, the USB dropped for 11 s and the UPS turned its outlets off as it had been told.
        let before: Vec<Kind> = ended.iter().map(|e| e.kind).collect();
        assert_eq!(before, [Kind::Silent, Kind::Off]);
        assert_eq!(open.len(), 1);
        let outage = &open[0];
        assert_eq!(outage.kind, Kind::Outage);
        assert!((5_000..8_000).contains(&outage.held.unwrap()), "{outage:?}");
        assert_eq!(outage.curve.first().unwrap().1, 13.6);
        assert_eq!(outage.curve.last().unwrap().1, 10.3);
    }

    #[test]
    fn the_recorded_self_test_raises_no_alarm() {
        let csv = include_str!("../data/ordenes-2026-12-23/orden-autotest.csv");
        assert_eq!(play(csv), (vec![], vec![]));
    }

    #[test]
    fn a_correction_keeps_the_most_that_it_did_and_ends_with_it() {
        let to = |input, output| Reading {
            output,
            ..reading(input)
        };
        // A reading alone may be the output that has not caught up yet.
        assert_eq!(
            ended([to(220.0, 200.0), to(220.0, 220.0), to(220.0, 220.0)]),
            []
        );
        let high = [to(252.0, 220.0), to(256.0, 222.0), to(230.0, 230.0)];
        let events = ended(high.into_iter().chain([to(230.0, 230.0)]));
        let trim = events.iter().find(|e| e.kind == Kind::Trim).unwrap();
        assert_eq!(
            (trim.start, trim.end, trim.worst),
            (0, Some(2000), Some(34.0))
        );
        // The outage that comes after it is not the biggest of them.
        let cut = [to(196.0, 224.0), to(196.0, 224.0), to(0.0, 220.0)];
        let events = ended(cut.into_iter().chain([to(0.0, 220.0)]));
        let boost = events.iter().find(|e| e.kind == Kind::Boost).unwrap();
        assert_eq!(boost.worst, Some(28.0));
        // The same voltage at both sides, whatever the signal says, is not a correction.
        let says = Reading {
            bits: Reading::CORRECTS,
            ..to(220.0, 220.0)
        };
        assert_eq!(correction(&says), None);
    }

    #[test]
    fn the_recorded_low_voltage_comes_out_raised() {
        let (_, open) = play(include_str!("../data/elevador-2026-12-23.csv"));
        let kinds: Vec<Kind> = open.iter().map(|e| e.kind).collect();
        assert_eq!(kinds, [Kind::Low, Kind::Boost]);
        assert_eq!(open[0].worst, Some(190.0));
        assert!((28.0..=32.0).contains(&open[1].worst.unwrap()), "{open:?}");
    }

    #[test]
    fn the_recorded_order_to_turn_off_is_not_an_outage() {
        let csv = include_str!("../data/ordenes-2026-12-23/orden-apagado-1min.csv");
        let (ended, open) = play(csv);
        assert_eq!(ended, []);
        assert_eq!(open.iter().map(|e| e.kind).collect::<Vec<_>>(), [Kind::Off]);
    }

    #[test]
    fn the_recorded_drops_of_the_usb_are_only_gaps() {
        let (ended, open) = play(include_str!("../data/caida-usb-2026-12-23.csv"));
        assert_eq!(
            ended.iter().map(|e| e.kind).collect::<Vec<_>>(),
            [Kind::Silent]
        );
        assert_eq!(open, []);
    }

    #[test]
    fn a_line_of_the_file_brings_the_event_back() {
        let event = Event {
            end: Some(9_500),
            held: Some(7_000),
            curve: vec![(500, 13.6), (3_500, 10.3)],
            ..Event::new(Kind::Outage, 1_000)
        };
        assert_eq!(Event::parse(&event.text()), Some(event));
        let open = Event::new(Kind::Outage, 1_000);
        assert_eq!(Event::parse(&open.text()), Some(open));
        for bad in [
            "",
            "outage,1,2",
            "outage,x,,,,",
            "outage,1,,,,5",
            "storm,1,,,,",
        ] {
            assert_eq!(Event::parse(bad), None, "{bad:?}");
        }
    }
}
