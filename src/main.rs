//! voltscope: the voltage that your UPS sees, live, and what happened to it.
//!
//! Usage:
//!   voltscope                 measures from the tray and opens the page
//!   voltscope --background    the same without opening the page (used to start with Windows)
//!   voltscope diagnose        prints what the UPS answers for a few seconds

#![windows_subsystem = "windows"]

mod answer;
mod badge;
mod browser;
mod collector;
mod config;
mod curve;
mod events;
mod firewall;
mod history;
mod http;
mod json;
mod lang;
mod notices;
mod recorder;
mod tray;
mod ups;
mod win;

use std::net::TcpListener;
use std::path::PathBuf;
use std::time::{Duration, Instant};

use windows_sys::Win32::System::Console::{ATTACH_PARENT_PROCESS, AttachConsole};

/// The first one is the usual address; the rest are for when another program took it.
const PORTS: std::ops::Range<u16> = 8887..8897;

/// The phones come in through another port, this much further: the usual one never leaves this PC.
pub const PHONES: u16 = 10;

/// Overrides the folder of the data, to try things without touching the real history.
const DATA: &str = "VOLTSCOPE_DATA";

fn data_dir() -> PathBuf {
    std::env::var_os(DATA).map_or_else(
        || PathBuf::from(std::env::var_os("LOCALAPPDATA").unwrap_or_default()).join("voltscope"),
        PathBuf::from,
    )
}

fn diagnose() {
    println!("voltscope {}", env!("CARGO_PKG_VERSION"));
    let Some(mut ups) = ups::Ups::connect() else {
        return println!(
            "{}",
            say!(
                "No encuentro ningún UPS compatible por USB (Powercom 0D9F:0004).",
                "There is no compatible UPS on the USB (Powercom 0D9F:0004)."
            )
        );
    };
    println!("UPS: {:?}", ups.extras());
    let began = Instant::now();
    while began.elapsed() < Duration::from_secs(7) {
        match ups.next() {
            Ok(Some(answer)) => println!("{:5.1} s  {answer:?}", began.elapsed().as_secs_f64()),
            Ok(None) => {}
            Err(e) => {
                let why = say!("Se cortó la conexión: {e}", "The connection dropped: {e}");
                return println!("{why}");
            }
        }
        std::thread::sleep(Duration::from_millis(200));
    }
}

fn main() {
    let arg = std::env::args().nth(1);
    let data_dir = data_dir();
    lang::choose(config::Config::load(&data_dir).lang);
    if arg.as_deref() == Some("diagnose") {
        unsafe { AttachConsole(ATTACH_PARENT_PROCESS) };
        return diagnose();
    }
    if arg.as_deref() == Some(firewall::ALLOW) {
        let port = std::env::args().nth(2).and_then(|port| port.parse().ok());
        return port.into_iter().for_each(firewall::allow);
    }
    let background = arg.as_deref() == Some("--background");
    for port in PORTS {
        let url = format!("http://127.0.0.1:{port}");
        if let Ok(listener) = TcpListener::bind(("127.0.0.1", port)) {
            let first_run = !data_dir.exists();
            let hub = collector::start(data_dir);
            std::thread::spawn(move || http::serve(listener, hub, port));
            std::thread::spawn(move || http::serve_phones(hub, port + PHONES));
            if !background {
                browser::open(&url, browser::prefers_own_window());
            }
            return tray::run(hub, url, first_run);
        }
        // Already running: launching it again means the user wants to see it. With other data it is
        // another one, and it goes beside it.
        let running = || http::ask(port, "/version").is_some_and(|v| v.starts_with(http::NAME));
        if std::env::var_os(DATA).is_none() && running() {
            if !background {
                browser::open(&url, browser::prefers_own_window());
            }
            return;
        }
    }
    let (first, last) = (PORTS.start, PORTS.end - 1);
    tray::show_error(&say!(
        "No se pudo iniciar: los puertos {first} a {last} están ocupados por otros programas.",
        "It could not start: ports {first} to {last} are taken by other programs."
    ));
}

#[cfg(test)]
mod tests {
    #[test]
    fn the_exe_properties_show_the_current_version() {
        let version: Vec<u8> = env!("CARGO_PKG_VERSION")
            .encode_utf16()
            .flat_map(u16::to_le_bytes)
            .collect();
        let resource = include_bytes!("../assets/voltscope.res");
        assert!(
            resource.windows(version.len()).any(|part| part == version),
            "update assets/voltscope.rc and compile it again"
        );
    }
}
