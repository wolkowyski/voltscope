//! Asks the UPS all the time, and keeps what the page, the icon and the files need.

use std::collections::VecDeque;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Condvar, Mutex, MutexGuard, PoisonError};
use std::time::{Duration, SystemTime};

use crate::answer::{Answer, Battery, Rating, Reading};
use crate::config::Config;
use crate::curve::Curve;
use crate::events::{Event, Kind, MAINS, Watch};
use crate::history::{History, STEP};
use crate::notices::{Notice, Notices};
use crate::recorder::{Moment, Recorder};
use crate::ups::{Extras, Ups};
use crate::win::{awake, uptime};
use crate::{json, lang, say};

/// Each answer of the UPS can be read for about 0.4 s.
const PACE: Duration = Duration::from_millis(200);
/// Between two tries of finding it.
const AGAIN: u64 = 1_000;
/// How often the figures that hardly change are read.
const EXTRAS: u64 = 15_000;
/// If the clock moved this much more than the time the PC was awake, it slept, or the clock was set.
const ASLEEP: u64 = 5_000;
/// What the page draws reading by reading.
const RECENT: u64 = 3_600_000;
const DAY: u64 = 86_400;
/// The most that is sent reading by reading at once, in milliseconds.
const CLOSE_UP: u64 = 3_600_000;
/// A page hears something at least this often, so that both sides notice a lost connection.
const HEARTBEAT: Duration = Duration::from_secs(10);

pub fn now() -> u64 {
    let since = SystemTime::now().duration_since(SystemTime::UNIX_EPOCH);
    since.map_or(0, |d| d.as_millis() as u64)
}

/// What the last reading of the time before means if nobody closed the program. An outage already tells that
/// it took the PC with it, and if the PC did not start again since then, it was only the program.
fn died(last: &Moment, started: u64) -> Option<Event> {
    (started > last.at && last.input >= MAINS).then(|| Event {
        end: Some(last.at),
        worst: Some(last.input),
        ..Event::new(Kind::Died, last.at)
    })
}

struct Inner {
    config: Config,
    history: History,
    recorder: Recorder,
    watch: Watch,
    notices: Notices,
    to_tell: VecDeque<Notice>,
    curve: Curve,
    /// The last hour.
    recent: VecDeque<Moment>,
    reading: Option<Reading>,
    volts: Option<f64>,
    charge: Option<f64>,
    temperature: Option<f64>,
    /// The lowest and the highest since this began: output, hertz, battery with mains, and load.
    ranges: [Option<(f64, f64)>; 4],
    rating: Option<Rating>,
    extras: Option<Extras>,
    /// Which one of the units of Powercom it is.
    unit: String,
    /// When the UPS answered for the last time, or when this began.
    last: u64,
    connected: bool,
    /// Times that the USB dropped since this began.
    began: u64,
    drops: u32,
    /// Grows with every change, and with every event that is written down.
    serial: u64,
    noted: u64,
}

pub struct Hub {
    inner: Mutex<Inner>,
    changed: Condvar,
    /// The figures that hardly change have to be read again now.
    asked: AtomicBool,
    dir: PathBuf,
}

/// What the icon says.
pub struct Summary {
    pub reading: Option<Reading>,
    pub open: Option<Event>,
    /// The UPS is raising the voltage, or lowering it.
    pub corrects: bool,
    pub answers: bool,
}

impl Hub {
    pub fn new(dir: PathBuf) -> Self {
        let _ = std::fs::create_dir_all(&dir);
        let now = now();
        let mut history = History::load(dir.clone());
        let (recorder, last) = Recorder::load(&dir);
        if let Some(last) = last {
            let step = STEP * 1000;
            history.recover(&recorder.read(last.at / step * step, last.at));
            if let Some(event) = died(&last, now.saturating_sub(uptime())) {
                history.note(event);
            }
        }
        recorder.tidy(now, &history.matters());
        let inner = Inner {
            config: Config::load(&dir),
            history,
            watch: Watch::default(),
            notices: Notices::default(),
            to_tell: VecDeque::new(),
            curve: Curve::load(&dir),
            recent: recorder.read(now.saturating_sub(RECENT), now).into(),
            recorder,
            reading: None,
            volts: None,
            charge: None,
            temperature: None,
            ranges: [None; 4],
            rating: None,
            extras: None,
            unit: String::new(),
            last: now,
            connected: false,
            began: now,
            drops: 0,
            serial: 0,
            noted: 0,
        };
        Self {
            inner: Mutex::new(inner),
            changed: Condvar::new(),
            asked: AtomicBool::new(false),
            dir,
        }
    }

    /// A panic in another thread does not make what it was holding any less useful.
    fn lock(&self) -> MutexGuard<'_, Inner> {
        self.inner.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn change<T>(&self, change: impl FnOnce(&mut Inner) -> T) -> T {
        let mut inner = self.lock();
        let result = change(&mut inner);
        inner.serial += 1;
        self.changed.notify_all();
        result
    }

    fn take(&self, now: u64, answer: Answer) {
        self.change(|inner| match answer {
            Answer::Rating(rating) => inner.rating = Some(rating),
            Answer::Status(reading) => inner.read(now, reading),
        });
    }

    /// Whether there is a UPS to ask.
    fn connection(&self, connected: bool) {
        if self.lock().connected != connected {
            self.change(|inner| {
                inner.connected = connected;
                inner.drops += u32::from(!connected);
            });
        }
    }

    /// Nothing new: maybe it has been too long.
    fn wait(&self, now: u64) {
        let mut inner = self.lock();
        let last = inner.last;
        let news = inner.watch.silence(now, last);
        let any = !news.is_empty();
        inner.note(news);
        inner.tell(now);
        if any {
            inner.serial += 1;
            self.changed.notify_all();
        }
    }

    /// The PC was asleep since `slept`: it is not that the UPS was silent.
    fn woke(&self, slept: u64, now: u64) {
        self.change(|inner| {
            let last = inner.last;
            let news = inner.watch.finish(last, slept);
            inner.note(news);
            inner.last = now;
        });
    }

    /// Saves what is only in memory. An outage stays open: the next start tells that the PC turned off.
    pub fn close(&self) {
        self.change(|inner| {
            let last = inner.last;
            let news = inner.watch.finish(last, now());
            inner.note(news);
            if let Some(outage) = inner.watch.outage() {
                inner.history.note(outage.clone());
            }
            inner.history.flush();
            inner.recorder.close();
            inner.curve.save();
        });
    }

    /// So that the user sees what they look like.
    pub fn try_notice(&self) {
        self.lock().to_tell.push_back(Notice {
            title: say!("Así avisa VoltScope", "This is how VoltScope tells you"),
            text: say!(
                "Si se corta la luz o la tensión anda mal, te enterás acá.",
                "If the power goes out or the voltage is wrong, you will know here."
            ),
        });
    }

    /// Something was asked of the UPS: what it did has to show at once.
    pub fn look_again(&self) {
        self.asked.store(true, Ordering::Relaxed);
    }

    /// Where everything is kept.
    pub fn folder(&self) -> &Path {
        &self.dir
    }

    pub fn next_notice(&self) -> Option<Notice> {
        self.lock().to_tell.pop_front()
    }

    pub fn config(&self) -> Config {
        self.lock().config.clone()
    }

    pub fn set_config(&self, changes: &str) -> Result<(), String> {
        self.change(|inner| {
            let config = inner.config.with(changes)?;
            let failed = |e| say!("No se pudo guardar: {e}", "It could not be saved: {e}");
            config.save(&self.dir).map_err(failed)?;
            lang::choose(config.lang);
            inner.config = config;
            Ok(())
        })
    }

    pub fn summary(&self) -> Summary {
        let inner = self.lock();
        let correction = |e: &&Event| matches!(e.kind, Kind::Boost | Kind::Trim);
        let told = |e: &&Event| {
            matches!(
                e.kind,
                Kind::Outage | Kind::Low | Kind::High | Kind::Off | Kind::Silent
            )
        };
        let open = inner.watch.going_on().find(told).cloned();
        let answers = !inner.watch.open().any(|e| e.kind == Kind::Silent);
        Summary {
            reading: inner.reading.filter(|_| answers),
            open,
            corrects: inner.watch.open().any(|e| correction(&e)),
            answers: answers && inner.reading.is_some(),
        }
    }

    /// Waits until the user lets the phones in (`true`) or stops doing it.
    pub fn wait_for_phones(&self, wanted: bool) {
        let other = |inner: &mut Inner| inner.config.phone.is_some() != wanted;
        let done = self.changed.wait_while(self.lock(), other);
        drop(done.unwrap_or_else(PoisonError::into_inner));
    }

    /// Everything that a page needs to begin. `phone`: it is not on this PC.
    pub fn state_json(&self, phone: bool) -> String {
        let inner = self.lock();
        let detail = inner.recorder.since().map(|at| at as f64);
        format!(
            r#"{{"version":"{}","now":{},"detail":{},"recent":{},"volts":{},"events":{}}}"#,
            env!("CARGO_PKG_VERSION"),
            inner.json(phone),
            json::number(detail, 0),
            json::list(inner.recent.iter().map(Moment::json)),
            inner.history.volts_json((now() / 1000).saturating_sub(DAY)),
            inner.history.events_json()
        )
    }

    pub fn volts_json(&self, since: u64) -> String {
        self.lock().history.volts_json(since)
    }

    pub fn events_json(&self) -> String {
        self.lock().history.events_json()
    }

    /// Reading by reading, between two moments in milliseconds.
    pub fn detail_json(&self, from: u64, to: u64) -> String {
        let to = to.min(from.saturating_add(CLOSE_UP));
        let found = self.lock().recorder.read(from, to);
        json::list(found.iter().map(Moment::json))
    }

    pub fn curve_json(&self) -> String {
        self.lock().curve.json()
    }

    /// Waits for something newer than `seen` and gives it, or None if there is still nothing.
    pub fn news(&self, seen: &mut u64, phone: bool) -> Option<String> {
        let same = |inner: &mut Inner| inner.serial == *seen;
        let (inner, _) = self
            .changed
            .wait_timeout_while(self.lock(), HEARTBEAT, same)
            .unwrap_or_else(PoisonError::into_inner);
        if inner.serial == *seen {
            return None;
        }
        *seen = inner.serial;
        Some(inner.json(phone))
    }
}

impl Inner {
    fn read(&mut self, now: u64, reading: Reading) {
        self.watch.gauge = self.config.gauge;
        self.watch.power = Some(self.config.power);
        let news = self.watch.read(now, &reading, self.config.limits);
        self.note(news);
        self.reading = Some(reading);
        match reading.battery {
            Battery::Volts(volts) => {
                self.volts = Some(volts);
                // The other kind of answer brings the frequency in the place of the temperature.
                self.temperature = Some(reading.temperature);
            }
            Battery::Charge(charge) => self.charge = Some(charge),
        }
        if let Some(outage) = self.watch.outage() {
            if outage.end.is_none() {
                self.history.follow(now, outage);
            }
        } else {
            let volts = self
                .volts
                .filter(|_| matches!(reading.battery, Battery::Volts(_)));
            let new = [
                Some(reading.output),
                Some(reading.hertz),
                volts,
                Some(reading.load),
            ];
            for (range, new) in self.ranges.iter_mut().zip(new) {
                let Some(new) = new else { continue };
                let (low, high) = range.unwrap_or((new, new));
                *range = Some((low.min(new), high.max(new)));
            }
            let Reading {
                input,
                output,
                load,
                ..
            } = reading;
            if self.history.add(now, input, output, load) {
                self.curve.save();
            }
            // With its outlets off there is nothing to learn.
            if !self.watch.open().any(|e| e.kind == Kind::Off) {
                self.curve.add(input, output);
            }
        }
        self.last = now;
        let moment = Moment {
            at: now,
            input: reading.input,
            output: reading.output,
            load: reading.load,
            battery: match reading.battery {
                Battery::Volts(volts) => Some(volts),
                Battery::Charge(_) => None,
            },
        };
        let unusual = self.watch.open().next().is_some();
        if self.recorder.add(moment, unusual) {
            self.recorder.tidy(now, &self.history.matters());
        }
        self.recent.push_back(moment);
        while self.recent.front().is_some_and(|m| m.at + RECENT < now) {
            self.recent.pop_front();
        }
        self.tell(now);
    }

    fn note(&mut self, news: Vec<Event>) {
        for event in news {
            if self.config.tells(event.kind) {
                self.to_tell.extend(self.notices.ended(&event));
            }
            self.history.note(event);
            self.noted += 1;
        }
    }

    fn tell(&mut self, now: u64) {
        let (notices, reading) = (&mut self.notices, self.reading.as_ref());
        let wanted = self.watch.going_on().filter(|e| self.config.tells(e.kind));
        let new = wanted.filter_map(|event| notices.going_on(now, event, reading));
        self.to_tell.extend(new);
    }

    /// What changes, and the settings: they can be changed from the icon or from another page.
    fn json(&self, phone: bool) -> String {
        let config = if phone {
            self.config.for_phones()
        } else {
            self.config.clone()
        };
        let n = |value: Option<f64>, decimals| json::number(value, decimals);
        let r = self.reading;
        let reading = r.map_or("null".into(), |r| {
            format!(
                r#"{{"input":{:.0},"fault":{:.0},"output":{:.0},"load":{:.0},"hertz":{:.1},"bits":{}}}"#,
                r.input, r.fault, r.output, r.load, r.hertz, r.bits
            )
        });
        let rating = self.rating.map_or("null".into(), |r| {
            format!(
                r#"{{"volts":{:.0},"amps":{:.0},"battery":{:.0},"hertz":{:.0}}}"#,
                r.volts, r.amps, r.battery, r.hertz
            )
        });
        let extras = self.extras.map_or("null".into(), |e| {
            let (year, month, day) = (1980 + (e.date >> 9), e.date >> 5 & 15, e.date & 31);
            format!(
                r#"{{"beeper":{},"test":{},"status":{},"date":"{year}-{month:02}-{day:02}","runtime":{}}}"#,
                e.beeper, e.test, e.status, e.runtime
            )
        });
        let ranges = self.ranges.iter().map(|range| {
            range.map_or("null".into(), |(low, high)| format!("[{low:.1},{high:.1}]"))
        });
        format!(
            r#"{{"config":{},"at":{},"reading":{reading},"volts":{},"charge":{},"temperature":{},"ranges":{},"rating":{rating},"extras":{extras},"unit":{},"connected":{},"drops":{},"began":{},"open":{},"noted":{}}}"#,
            config.json(),
            self.last,
            n(self.volts, 1),
            n(self.charge, 0),
            n(self.temperature, 1),
            json::list(ranges),
            json::text(&self.unit),
            self.connected,
            self.drops,
            self.began,
            json::list(self.watch.open().map(Event::json)),
            self.noted
        )
    }
}

/// Never comes back.
fn measure(hub: &Hub) {
    let mut ups: Option<Ups> = None;
    let (mut tried, mut extras_at) = (None, None);
    let long = |since: Option<u64>, ms| since.is_none_or(|since| awake() - since >= ms);
    let mut before = now();
    let mut ahead = before.wrapping_sub(awake());
    loop {
        let now = now();
        // An answer that takes long is not a nap: that time counts in both.
        let ahead_now = now.wrapping_sub(awake());
        if (ahead_now.wrapping_sub(ahead) as i64).unsigned_abs() > ASLEEP {
            hub.woke(before, now);
        }
        (before, ahead) = (now, ahead_now);
        if ups.is_none() && long(tried, AGAIN) {
            tried = Some(awake());
            ups = Ups::connect();
            if let Some(found) = &ups {
                hub.change(|inner| inner.unit.clone_from(&found.unit));
                hub.connection(true);
            }
        }
        if let Some(open) = &mut ups {
            let answer = open.next().and_then(|answer| {
                if hub.asked.swap(false, Ordering::Relaxed) || long(extras_at, EXTRAS) {
                    let extras = open.extras()?;
                    extras_at = Some(awake());
                    if hub.lock().extras != Some(extras) {
                        hub.change(|inner| inner.extras = Some(extras));
                    }
                }
                Ok(answer)
            });
            match answer {
                Ok(Some(answer)) => hub.take(now, answer),
                Ok(None) => {}
                Err(_) => {
                    // The USB dropped: the handle is of no use any more.
                    ups = None;
                    hub.connection(false);
                }
            }
        }
        hub.wait(now);
        std::thread::sleep(PACE);
    }
}

/// Plays a recording at its own pace, over and over, to see the page in an outage without cutting
/// the power: `VOLTSCOPE_PLAY=data\corte-monitor.csv cargo run`.
#[cfg(debug_assertions)]
fn play(hub: &Hub, path: &std::ffi::OsStr) {
    let csv = std::fs::read_to_string(path).expect("the recording");
    let lines = crate::answer::recording::read(&csv);
    loop {
        let (began, mut last) = (now(), None);
        for (time, raw) in &lines {
            while now() < began + time {
                std::thread::sleep(Duration::from_millis(20));
            }
            hub.connection(raw.is_some());
            let answer = raw.as_deref().and_then(crate::answer::parse);
            if answer != last {
                answer
                    .into_iter()
                    .for_each(|answer| hub.take(now(), answer));
                last = answer;
            }
            hub.wait(now());
        }
    }
}

pub fn start(dir: PathBuf) -> &'static Hub {
    let hub: &'static Hub = Box::leak(Box::new(Hub::new(dir)));
    #[cfg(debug_assertions)]
    if let Some(path) = std::env::var_os("VOLTSCOPE_PLAY") {
        std::thread::spawn(move || play(hub, &path));
        return hub;
    }
    std::thread::spawn(move || measure(hub));
    hub
}

#[cfg(test)]
mod tests {
    use super::*;

    fn hub(name: &str) -> Hub {
        let dir = std::env::temp_dir().join(format!("voltscope-hub-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        Hub::new(dir)
    }

    fn answer(input: &str) -> Answer {
        let text = format!("/({input} {input} 220.0 010 49.7 13.8 25.0 00001000\r");
        crate::answer::parse(text.as_bytes()).unwrap() // the slash is a 47, its length
    }

    #[test]
    fn a_nap_of_the_pc_is_not_the_ups_being_silent() {
        let hub = hub("nap");
        let (began, hour) = (now(), 3_600_000);
        hub.take(began, answer("190.0"));
        hub.take(began + 2_000, answer("190.0"));
        hub.woke(began + 2_200, began + hour);
        hub.wait(began + hour + 1_000);
        assert!(hub.summary().open.is_none());
        // The low voltage ended with the last thing that was seen of it.
        let events = hub.events_json();
        assert!(events.contains(&format!(r#""end":{}"#, began + 2_000)));
        // Without a nap, it is, and it lasts until the next one.
        hub.wait(began + 2 * hour);
        assert_eq!(hub.summary().open.unwrap().kind, Kind::Silent);
        hub.woke(began + 3 * hour, began + 4 * hour);
        let end = format!(r#""end":{}"#, began + 3 * hour);
        assert!(hub.events_json().contains(&end));
        std::fs::remove_dir_all(&hub.dir).unwrap();
    }

    #[test]
    fn a_pc_that_turned_off_suddenly_is_told_when_it_comes_back() {
        let last = Moment {
            at: 10_000,
            input: 204.0,
            output: 204.0,
            load: 47.0,
            battery: None,
        };
        let event = died(&last, 60_000).unwrap();
        assert_eq!((event.kind, event.start), (Kind::Died, 10_000));
        assert_eq!(event.worst, Some(204.0));
        assert_eq!(died(&last, 5_000), None); // only the program stopped
        assert_eq!(died(&Moment { input: 0.0, ..last }, 60_000), None);
    }

    #[test]
    fn what_was_read_is_still_there_after_starting_again() {
        let hub = hub("again");
        let began = now() - 4_000;
        for (i, volts) in ["204.0", "190.0", "188.0"].into_iter().enumerate() {
            hub.take(began + i as u64 * 1000, answer(volts));
        }
        // Nobody closes it: it is as if the program had been stopped.
        let again = Hub::new(hub.dir.clone());
        let read = again.detail_json(began, began + 60_000);
        assert_eq!(read.matches("],[").count(), 2, "{read}");
        let state = again.state_json(false);
        assert!(state.contains(&format!(r#""detail":{began},"recent":{read}"#)));
        assert!(again.volts_json(0).contains(",188,"), "the five minutes");
        assert!(!again.events_json().contains("died"));
        std::fs::remove_dir_all(&hub.dir).unwrap();
    }

    #[test]
    fn a_change_of_the_settings_reaches_every_page_and_the_key_only_this_pc() {
        let hub = hub("settings");
        let (mut here, mut there) = (u64::MAX, u64::MAX);
        hub.news(&mut here, false);
        hub.news(&mut there, true);
        hub.set_config("low=210\nphone=new").unwrap();
        let key = hub.config().phone.unwrap();
        let (here, there) = (hub.news(&mut here, false), hub.news(&mut there, true));
        let (here, there) = (here.unwrap(), there.unwrap());
        assert!(here.contains(r#""low":"210""#) && here.contains(&key));
        assert!(there.contains(r#""low":"210""#) && !there.contains(&key));
        std::fs::remove_dir_all(&hub.dir).unwrap();
    }
}
