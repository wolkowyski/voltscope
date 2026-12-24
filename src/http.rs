//! The page and its data. One thread per connection: the few pages that can be open do not
//! justify a web framework.
//!
//! There are two doors. The one of this PC listens on 127.0.0.1 only and can do everything. The
//! one for phones exists only while the user wants it, asks for a key and can only look.

use std::io::{BufRead, BufReader, Read, Write};
use std::net::{IpAddr, Ipv4Addr, TcpListener, TcpStream, UdpSocket};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::time::Duration;

use crate::collector::Hub;
use crate::config::Config;
use crate::ups::{Order, Ups};
use crate::{firewall, json, say, tray, win};

/// The scripts of the page, each one with its topic. They travel as one: that way they share what they
/// define, and nothing can happen on the page while only some of them have arrived.
const APP_JS: &str = concat!(
    include_str!("../web/base/base.js"),
    include_str!("../web/base/motion.js"),
    include_str!("../web/base/sums.js"),
    include_str!("../web/base/ground.js"),
    include_str!("../web/ups3d/solid.js"),
    include_str!("../web/ups3d/inside.js"),
    include_str!("../web/ups3d/ups.js"),
    include_str!("../web/ups3d/engine.js"),
    include_str!("../web/ups3d/scene.js"),
    include_str!("../web/ups3d/still.js"),
    include_str!("../web/base/series.js"),
    include_str!("../web/base/chart.js"),
    include_str!("../web/pages/power.js"),
    include_str!("../web/pages/plan.js"),
    include_str!("../web/pages/curve.js"),
    include_str!("../web/pages/facts.js"),
    include_str!("../web/now/diagram.js"),
    include_str!("../web/now/orders.js"),
    include_str!("../web/now/now.js"),
    include_str!("../web/now/battery.js"),
    include_str!("../web/now/parts.js"),
    include_str!("../web/now/trials.js"),
    include_str!("../web/now/part.js"),
    include_str!("../web/pages/week.js"),
    include_str!("../web/pages/history.js"),
    include_str!("../web/pages/table.js"),
    include_str!("../web/pages/compare.js"),
    include_str!("../web/pages/closeup.js"),
    include_str!("../web/now/pretend.js"),
    include_str!("../web/now/replay.js"),
    include_str!("../web/now/lab.js"),
    include_str!("../web/pages/papers.js"),
    include_str!("../web/pages/phone.js"),
    include_str!("../web/pages/settings.js"),
    include_str!("../web/now/hello.js"),
    include_str!("../web/base/live.js"),
);
/// Its styles, also as one, in this order: the last ones are for small windows and for paper.
const STYLE: &str = concat!(
    include_str!("../web/style/base.css"),
    include_str!("../web/style/now.css"),
    include_str!("../web/style/power.css"),
    include_str!("../web/style/history.css"),
    include_str!("../web/style/data.css"),
    include_str!("../web/style/settings.css"),
    include_str!("../web/style/hello.css"),
    include_str!("../web/style/dialogs.css"),
    include_str!("../web/style/parts.css"),
    include_str!("../web/style/pretend.css"),
    include_str!("../web/style/closeup.css"),
    include_str!("../web/style/motion.css"),
    include_str!("../web/style/narrow.css"),
);
/// Path, type and content of what the page is made of.
const PAGE: [(&str, &str, &str); 4] = [
    ("/", HTML, include_str!("../web/index.html")),
    ("/style.css", CSS, STYLE),
    ("/boot.js", SCRIPT, include_str!("../web/boot.js")),
    ("/app.js", SCRIPT, APP_JS),
];
/// What a phone sees until it shows its key.
const PAIR_HTML: &str = include_str!("../web/pair.html");
const PAIR_JS: &str = include_str!("../web/pair.js");
const ICON: &[u8] = include_bytes!("../assets/icon.png");
const MAX_REQUEST: u64 = 16 * 1024;
/// A copy of the data grows about 6 MB per year.
const MAX_COPY: u64 = 128 * 1024 * 1024;
/// What `/version` answers starts like this, so a second launch recognises the first one.
pub const NAME: &str = "voltscope ";
const TIMEOUT: Duration = Duration::from_secs(5);
const COOKIE: &str = "voltscope";
/// Connections from outside at the same time: plenty for a family, and not enough to do harm.
const MAX_PHONES: usize = 24;
/// What a wrong key costs, on top of being one in 10^24.
const WRONG_KEY: Duration = Duration::from_millis(500);
/// Whether the door for phones could be opened, and how many pages are looking through it.
static PHONES_OPEN: AtomicBool = AtomicBool::new(false);
static PHONES_LOOKING: AtomicUsize = AtomicUsize::new(0);

const HTML: &str = "text/html; charset=utf-8";
const CSS: &str = "text/css; charset=utf-8";
const SCRIPT: &str = "text/javascript; charset=utf-8";
const TEXT: &str = "text/plain; charset=utf-8";
const JSON: &str = "application/json";

fn respond_with(
    stream: &mut TcpStream,
    status: &str,
    kind: &str,
    headers: &str,
    body: &[u8],
) -> std::io::Result<()> {
    let head = format!(
        "HTTP/1.1 {status}\r\n\
         Content-Type: {kind}\r\n\
         Content-Length: {}\r\n\
         Content-Security-Policy: default-src 'none'; script-src 'self'; \
         style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; \
         manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'\r\n\
         X-Content-Type-Options: nosniff\r\n\
         Cross-Origin-Resource-Policy: same-origin\r\n\
         Referrer-Policy: no-referrer\r\n\
         Cache-Control: no-store\r\n\
         {headers}Connection: close\r\n\r\n",
        body.len()
    );
    stream.write_all(&[head.as_bytes(), body].concat())
}

fn respond(stream: &mut TcpStream, status: &str, kind: &str, body: &[u8]) -> std::io::Result<()> {
    respond_with(stream, status, kind, "", body)
}

/// A phone comes with the key it used.
fn stream_events(mut stream: TcpStream, hub: &Hub, key: Option<&str>) -> std::io::Result<()> {
    stream.write_all(
        b"HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nCache-Control: no-cache\r\nConnection: keep-alive\r\n\r\n",
    )?;
    let mut seen = u64::MAX;
    loop {
        let news = hub.news(&mut seen, key.is_some());
        if key.is_some() && hub.config().phone.as_deref() != key {
            return Ok(()); // its key was withdrawn while it was watching
        }
        // The comment also detects closed tabs.
        let data = match news {
            Some(now) => format!("data: {now}\n\n"),
            None => ": still here\n\n".into(),
        };
        stream.write_all(data.as_bytes())?;
    }
}

/// Other websites open in the browser can reach 127.0.0.1 too. Requiring our own host name stops
/// DNS rebinding, and requiring our own origin stops them from changing the settings.
fn is_own_host(host: &str, port: u16) -> bool {
    host == format!("127.0.0.1:{port}") || host == format!("localhost:{port}")
}

#[derive(Default)]
struct Request {
    method: String,
    path: String,
    host: String,
    origin: Option<String>,
    /// The key that this browser kept when it was let in.
    key: String,
    body: String,
}

impl Request {
    /// `may_be_long`: whether, by its head, what comes after can be a copy of the data.
    fn read(stream: &TcpStream, may_be_long: impl FnOnce(&Self) -> bool) -> std::io::Result<Self> {
        stream.set_read_timeout(Some(TIMEOUT))?;
        stream.set_write_timeout(Some(TIMEOUT))?;
        // Some browsers try HTTPS first even if the address says HTTP. Hanging up at once, instead
        // of waiting for a line that will not come, makes them go on with HTTP.
        const TLS_HANDSHAKE: u8 = 0x16;
        let mut first = [0];
        stream.peek(&mut first)?;
        if first[0] == TLS_HANDSHAKE {
            return Err(std::io::ErrorKind::InvalidData.into());
        }
        let mut reader = BufReader::new(stream.try_clone()?.take(MAX_REQUEST));
        let mut line = String::new();
        reader.read_line(&mut line)?;
        let mut words = line.split_whitespace().map(String::from);
        let mut request = Self {
            method: words.next().unwrap_or_default(),
            path: words.next().unwrap_or_default(),
            ..Self::default()
        };
        let mut length = 0;
        loop {
            let mut line = String::new();
            if reader.read_line(&mut line)? <= 2 {
                break;
            }
            let Some((name, value)) = line.split_once(':') else {
                continue;
            };
            let value = value.trim();
            match name.to_ascii_lowercase().as_str() {
                "host" => request.host = value.into(),
                "origin" => request.origin = Some(value.into()),
                "cookie" => {
                    let mut cookies = value.split(';').filter_map(|c| c.trim().split_once('='));
                    let ours = cookies.rfind(|(name, _)| *name == COOKIE);
                    request.key = ours.map_or(String::new(), |(_, key)| key.into());
                }
                "content-length" => length = value.parse().unwrap_or(0),
                _ => {}
            }
        }
        let most = if may_be_long(&request) {
            MAX_COPY
        } else {
            MAX_REQUEST
        };
        if length > most {
            return Err(std::io::ErrorKind::InvalidData.into());
        }
        reader.get_mut().set_limit(length);
        reader.take(length).read_to_string(&mut request.body)?;
        Ok(request)
    }

    /// From a page of this program, and not from another website.
    fn is_own(&self, port: u16) -> bool {
        let own = |origin: &String| {
            let host = origin.strip_prefix("http://");
            host.is_some_and(|host| is_own_host(host, port))
        };
        is_own_host(&self.host, port) && self.origin.as_ref().is_none_or(own)
    }
}

/// The page begins knowing the language that was chosen and what the UPS can give, so that it is never seen with others.
fn html(text: &str, config: &Config) -> String {
    let (lang, power) = (config.lang.id(), config.power);
    let start = format!(
        r#"<html lang="{lang}" data-power="{},{}""#,
        power.va, power.watts
    );
    text.replacen(r#"<html lang="es""#, &start, 1)
}

/// The figures of WattScope, which measures the PC, if it is open: they help to correct the estimate.
fn wattscope() -> Option<String> {
    // The usual port, and the next one in case it was taken: a closed one takes half a second to say so.
    (8787..8789).find_map(|port| {
        ask(port, "/version").filter(|version| version.starts_with("wattscope "))?;
        ask(port, "/now.json")
    })
}

/// What both doors show. None if there is no such thing.
fn look(stream: &mut TcpStream, hub: &Hub, path: &str, phone: bool) -> Option<std::io::Result<()>> {
    let page = PAGE.iter().find(|(name, ..)| *name == path);
    let (kind, body) = match path {
        "/state" => (JSON, hub.state_json(phone)),
        "/events" => (JSON, hub.events_json()),
        "/curve" => (JSON, hub.curve_json()),
        "/version" => (TEXT, format!("{NAME}{}", env!("CARGO_PKG_VERSION"))),
        "/icon.png" => return Some(respond(stream, "200 OK", "image/png", ICON)),
        _ if let Some((_, kind, body)) = page => (*kind, html(body, &hub.config())),
        _ => {
            let (what, times) = path.split_once("?from=")?;
            let (from, to) = times.split_once("&to=")?;
            let (from, to) = (from.parse().ok()?, to.parse().ok()?);
            match what {
                "/detail" => (JSON, hub.detail_json(from, to)),
                "/volts" => (JSON, hub.volts_json(from, to)),
                _ => return None,
            }
        }
    };
    Some(respond(stream, "200 OK", kind, body.as_bytes()))
}

fn handle(mut stream: TcpStream, hub: &Hub, port: u16) -> std::io::Result<()> {
    let request = Request::read(&stream, |r| r.path == "/copy" && r.is_own(port))?;
    if !request.is_own(port) {
        return respond(&mut stream, "403 Forbidden", TEXT, b"forbidden");
    }
    let mut answer = |kind, body: &str| respond(&mut stream, "200 OK", kind, body.as_bytes());
    match (request.method.as_str(), request.path.as_str()) {
        ("GET", "/live") => stream_events(stream, hub, None),
        ("GET", "/autostart") => answer(TEXT, if tray::autostart() { "on" } else { "off" }),
        ("POST", "/autostart") => {
            tray::set_autostart(request.body.trim() == "on");
            answer(TEXT, "")
        }
        ("POST", "/config") => match hub.set_config(&request.body) {
            Ok(()) => answer(TEXT, ""),
            Err(why) => respond(&mut stream, "400 Bad Request", TEXT, why.as_bytes()),
        },
        ("POST", "/order") => {
            let order = Order::parse(request.body.trim());
            let unknown = || say!("Esa orden no existe.", "There is no such order.");
            match order.ok_or_else(unknown).and_then(Ups::order) {
                Ok(()) => {
                    hub.look_again();
                    answer(TEXT, "")
                }
                Err(why) => respond(&mut stream, "409 Conflict", TEXT, why.as_bytes()),
            }
        }
        ("POST", "/notice") => {
            hub.try_notice();
            answer(TEXT, "")
        }
        ("GET", "/copy") => {
            let name = "Content-Disposition: attachment\r\n"; // the page gives it its name
            respond_with(&mut stream, "200 OK", TEXT, name, hub.copy().as_bytes())
        }
        ("POST", "/copy") => match hub.take_copy(&request.body) {
            Ok(()) => answer(TEXT, ""),
            Err(why) => respond(&mut stream, "400 Bad Request", TEXT, why.as_bytes()),
        },
        ("POST", "/folder") => {
            win::show(&hub.folder().to_string_lossy());
            answer(TEXT, "")
        }
        ("GET", "/wattscope") => answer(JSON, &wattscope().unwrap_or("null".into())),
        ("GET", "/phone") => answer(JSON, &phone_json(port)),
        ("POST", "/phone/allow") => match firewall::ask(port + crate::PHONES) {
            Ok(()) => answer(TEXT, ""),
            Err(why) => respond(&mut stream, "409 Conflict", TEXT, why.as_bytes()),
        },
        ("GET", path) if let Some(done) = look(&mut stream, hub, path, false) => done,
        _ => respond(&mut stream, "404 Not Found", TEXT, b"not found"),
    }
}

pub fn serve(listener: TcpListener, hub: &'static Hub, port: u16) {
    for stream in listener.incoming().flatten() {
        std::thread::spawn(move || {
            let _ = handle(stream, hub, port); // a closed tab is not an error worth reporting
        });
    }
}

// ---------- phones ----------

/// Without stopping at the first difference, so the time it takes says nothing about the key.
fn same_key(given: &str, key: &str) -> bool {
    let differences = given.bytes().zip(key.bytes()).map(|(a, b)| a ^ b);
    given.len() == key.len() && differences.fold(0, |all, d| all | d) == 0
}

/// A phone shows its key once and gets a cookie that no script can read. With it, it can only look.
fn handle_phone(mut stream: TcpStream, hub: &Hub) -> std::io::Result<()> {
    let request = Request::read(&stream, |_| false)?;
    let Some(key) = hub.config().phone else {
        return Ok(());
    };
    let welcome = same_key(&request.key, &key);
    match (request.method.as_str(), request.path.as_str()) {
        ("POST", "/pair") if same_key(request.body.trim(), &key) => {
            let cookie = format!(
                "Set-Cookie: {COOKIE}={key}; Max-Age=31536000; Path=/; HttpOnly; SameSite=Strict\r\n"
            );
            respond_with(&mut stream, "200 OK", TEXT, &cookie, b"")
        }
        ("POST", "/pair") => {
            std::thread::sleep(WRONG_KEY);
            respond(&mut stream, "403 Forbidden", TEXT, b"wrong key")
        }
        ("GET", "/icon.png") => respond(&mut stream, "200 OK", "image/png", ICON),
        ("GET", "/pair.js") => respond(&mut stream, "200 OK", SCRIPT, PAIR_JS.as_bytes()),
        ("GET", "/") if !welcome => respond(
            &mut stream,
            "200 OK",
            HTML,
            html(PAIR_HTML, &hub.config()).as_bytes(),
        ),
        _ if !welcome => respond(&mut stream, "401 Unauthorized", TEXT, b"key needed"),
        ("GET", "/live") => {
            PHONES_LOOKING.fetch_add(1, Ordering::Relaxed);
            let done = stream_events(stream, hub, Some(&key));
            PHONES_LOOKING.fetch_sub(1, Ordering::Relaxed);
            done
        }
        ("GET", "/app.json") => respond(&mut stream, "200 OK", JSON, app_json(&key).as_bytes()),
        ("GET", path) if let Some(done) = look(&mut stream, hub, path, true) => done,
        _ => respond(&mut stream, "403 Forbidden", TEXT, b"only on the PC"),
    }
}

/// What makes the page an app in the home screen of the phone. An app does not share the cookies of
/// the browser in an iPhone, so it opens with the key and gets its own.
fn app_json(key: &str) -> String {
    format!(
        r##"{{"name":"VoltScope","short_name":"VoltScope","display":"standalone","background_color":"#0d181c","theme_color":"#0d181c","start_url":"/#{key}","icons":[{{"src":"/icon.png","sizes":"192x192","type":"image/png"}}]}}"##
    )
}

/// Addresses of a home network, or of a private one made with Tailscale.
fn is_near(ip: IpAddr) -> bool {
    matches!(ip, IpAddr::V4(ip) if ip.is_private() || ip.is_loopback() || is_tailscale(ip))
}

/// The range that Tailscale gives out, 100.64.0.0/10.
fn is_tailscale(ip: Ipv4Addr) -> bool {
    let [a, b, ..] = ip.octets();
    a == 100 && b & 0b1100_0000 == 64
}

/// Opens the door while the user wants it, and closes it when they no longer do.
pub fn serve_phones(hub: &'static Hub, port: u16) {
    static INSIDE: AtomicUsize = AtomicUsize::new(0);
    loop {
        hub.wait_for_phones(true);
        let Ok(listener) = TcpListener::bind((Ipv4Addr::UNSPECIFIED, port)) else {
            std::thread::sleep(TIMEOUT); // another program has the port: it may leave it
            continue;
        };
        PHONES_OPEN.store(true, Ordering::Relaxed);
        std::thread::spawn(move || {
            hub.wait_for_phones(false);
            let _ = TcpStream::connect((Ipv4Addr::LOCALHOST, port)); // wakes the loop below
        });
        for stream in listener.incoming().flatten() {
            if hub.config().phone.is_none() {
                break;
            }
            let near = stream.peer_addr().is_ok_and(|peer| is_near(peer.ip()));
            if !near || INSIDE.load(Ordering::Relaxed) >= MAX_PHONES {
                continue;
            }
            INSIDE.fetch_add(1, Ordering::Relaxed);
            std::thread::spawn(move || {
                let _ = handle_phone(stream, hub);
                INSIDE.fetch_sub(1, Ordering::Relaxed);
            });
        }
        PHONES_OPEN.store(false, Ordering::Relaxed);
    }
}

/// The address this PC would use to talk to that one. Nothing is sent: the system only looks up
/// which network leads there.
fn address_towards(ip: Ipv4Addr) -> Option<Ipv4Addr> {
    let socket = UdpSocket::bind((Ipv4Addr::UNSPECIFIED, 0)).ok()?;
    socket.connect((ip, 9)).ok()?;
    match socket.local_addr().ok()?.ip() {
        IpAddr::V4(own) => Some(own),
        IpAddr::V6(_) => None,
    }
}

/// `{"open", "firewall", "home", "away", "looking"}`: whether phones can come in, where they find
/// this PC, and how many pages are open there.
fn phone_json(port: u16) -> String {
    const ANYWHERE: Ipv4Addr = Ipv4Addr::new(192, 0, 2, 1); // reserved for documentation
    const TAILSCALE: Ipv4Addr = Ipv4Addr::new(100, 100, 100, 100); // every member answers there
    let link = |ip: Option<Ipv4Addr>| {
        let url = ip.map(|ip| format!("http://{ip}:{}/", port + crate::PHONES));
        url.map_or("null".into(), |url| json::text(&url))
    };
    let home = address_towards(ANYWHERE).filter(|ip| ip.is_private());
    let away = address_towards(TAILSCALE).filter(|ip| is_tailscale(*ip));
    format!(
        r#"{{"open":{},"firewall":{},"home":{},"away":{},"looking":{}}}"#,
        PHONES_OPEN.load(Ordering::Relaxed),
        json::text(firewall::state(port + crate::PHONES)),
        link(home),
        link(away),
        PHONES_LOOKING.load(Ordering::Relaxed)
    )
}

/// What a voltscope answers on that port to a simple question.
pub fn ask(port: u16, path: &str) -> Option<String> {
    let address = std::net::SocketAddr::from(([127, 0, 0, 1], port));
    let mut stream = TcpStream::connect_timeout(&address, Duration::from_millis(500)).ok()?;
    stream.set_read_timeout(Some(Duration::from_secs(2))).ok()?;
    let request = format!("GET {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\n\r\n");
    stream.write_all(request.as_bytes()).ok()?;
    let mut answer = String::new();
    stream.take(MAX_REQUEST).read_to_string(&mut answer).ok()?;
    Some(answer.split_once("\r\n\r\n")?.1.into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn other_websites_can_neither_read_nor_change_anything() {
        let dir = std::env::temp_dir().join(format!("voltscope-http-{}", std::process::id()));
        let hub: &'static Hub = Box::leak(Box::new(Hub::new(dir.clone())));
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        std::thread::spawn(move || serve(listener, hub, port));
        let send = |head: &str, body: &str| {
            let mut stream = TcpStream::connect(("127.0.0.1", port)).unwrap();
            let length = body.len();
            let request = format!("{head}\r\nContent-Length: {length}\r\n\r\n{body}");
            stream.write_all(request.as_bytes()).unwrap();
            let mut answer = String::new();
            stream.read_to_string(&mut answer).unwrap();
            answer.split(' ').nth(1).unwrap().to_owned()
        };
        let own = format!("Host: 127.0.0.1:{port}");
        assert_eq!(send(&format!("GET /state HTTP/1.1\r\n{own}"), ""), "200");
        assert_eq!(send("GET /state HTTP/1.1\r\nHost: evil.example", ""), "403");
        let post = format!("POST /config HTTP/1.1\r\n{own}");
        let from = |origin: &str| format!("{post}\r\nOrigin: {origin}");
        assert_eq!(send(&from("http://evil.example"), "low=210"), "403");
        assert_eq!(hub.config().limits.low, 202.0);
        assert_eq!(
            send(&from(&format!("http://127.0.0.1:{port}")), "low=210"),
            "200"
        );
        assert_eq!(hub.config().limits.low, 210.0);
        assert_eq!(send(&post, "low=900"), "400");
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_phone_only_looks_and_only_with_the_key() {
        let dir = std::env::temp_dir().join(format!("voltscope-phone-{}", std::process::id()));
        let hub = Hub::new(dir.clone());
        hub.set_config("phone=new").unwrap();
        let key = hub.config().phone.unwrap();
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let send = |line: &str, cookie: &str, body: &str| {
            let mut client = TcpStream::connect(listener.local_addr().unwrap()).unwrap();
            let length = body.len();
            let request = format!(
                "{line} HTTP/1.1\r\nHost: x\r\nCookie: a=1; {COOKIE}={cookie}\r\nContent-Length: {length}\r\n\r\n{body}"
            );
            client.write_all(request.as_bytes()).unwrap();
            handle_phone(listener.accept().unwrap().0, &hub).unwrap();
            let mut answer = String::new();
            client.read_to_string(&mut answer).unwrap();
            answer
        };
        // Without it, only the page that asks for it.
        assert!(send("GET /", "", "").contains("/pair.js"));
        for path in [
            "/state",
            "/live",
            "/events",
            "/curve",
            "/volts?from=0&to=9",
            "/app.json",
        ] {
            let answer = send(&format!("GET {path}"), "wrong", "");
            assert!(answer.starts_with("HTTP/1.1 401"), "{path}");
        }
        assert!(send("POST /pair", "", "wrong").starts_with("HTTP/1.1 403"));
        assert!(send("POST /pair", "", &key).contains(&format!("Set-Cookie: {COOKIE}={key}")));
        // With it, it looks and nothing else, and the settings come without the key.
        let state = send("GET /state", &key, "");
        assert!(state.starts_with("HTTP/1.1 200") && !state.contains(&key));
        for line in [
            "POST /config",
            "POST /autostart",
            "POST /phone/allow",
            "POST /notice",
            "POST /order",
            "POST /folder",
            "GET /copy",
            "POST /copy",
            "GET /phone",
            "GET /wattscope",
        ] {
            assert!(
                send(line, &key, "low=210").starts_with("HTTP/1.1 403"),
                "{line}"
            );
        }
        assert_eq!(hub.config().limits.low, 202.0);
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn only_private_networks_are_near() {
        let near = |ip: &str| is_near(ip.parse().unwrap());
        assert!(near("192.168.1.7") && near("10.0.0.2") && near("100.101.102.103"));
        assert!(!near("8.8.8.8") && !near("100.128.0.1") && !near("::1"));
    }
}
