//! The small window that stays over everything else: the volts, the watts and what is going on, while something else is
//! being used. It is drawn here, without WebView2 and only when something changes: with a game running it has to cost nothing.

use std::cell::RefCell;
use std::path::{Path, PathBuf};
use std::ptr::{null, null_mut};

use windows_sys::Win32::Foundation::{HWND, LPARAM, LRESULT, POINT, RECT, SIZE, WPARAM};
use windows_sys::Win32::Graphics::Gdi::{
    AC_SRC_ALPHA, AC_SRC_OVER, BLENDFUNCTION, DT_NOPREFIX, DT_SINGLELINE, DT_VCENTER,
    MONITOR_DEFAULTTONULL, MonitorFromPoint,
};
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::UI::HiDpi::{GetDpiForSystem, GetDpiForWindow};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DefWindowProcW, DestroyWindow, GetWindowRect, HTCAPTION, HWND_TOPMOST,
    IDC_ARROW, LoadCursorW, PostMessageW, RegisterClassW, SPI_GETWORKAREA, SW_SHOWNOACTIVATE,
    SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, SetWindowPos, SetWindowTextW, ShowWindow,
    SystemParametersInfoW, ULW_ALPHA, UpdateLayeredWindow, WM_CONTEXTMENU, WM_DISPLAYCHANGE,
    WM_DPICHANGED, WM_EXITSIZEMOVE, WM_MOVING, WM_NCHITTEST, WM_NCLBUTTONDBLCLK, WM_NCRBUTTONUP,
    WNDCLASSW, WS_EX_LAYERED, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_EX_TOPMOST, WS_POPUP,
};

use crate::badge::Paper;
use crate::collector::{Summary, now};
use crate::config::Config;
use crate::events::Kind;
use crate::notices::duration;
use crate::say;
use crate::tray::{WM_TRAY, WM_WAKE};
use crate::win::wide;

const CLASS: &str = "VoltScope mini";
/// Where it was left.
const PLACE: &str = "mini.txt";
/// For a screen at 100 %. The first time it shows this far from the corner: under the buttons of a window that fills it.
const WIDE: i32 = 172;
const TALL: i32 = 60;
const AWAY: (i32, i32) = (16, 64);

type Colour = [u8; 3];
/// The ones of the dark theme of the page: over a game, any other would be a light in the eyes.
const PANEL: Colour = [0x12, 0x21, 0x27];
const INK: Colour = [0xE2, 0xEC, 0xEA];
const INK_2: Colour = [0x9D, 0xB0, 0xB3];
const LOW: Colour = [0x62, 0xAD, 0xF0];
const NORMAL: Colour = [0x5C, 0xC4, 0x8D];
const HIGH: Colour = [0xF2, 0x88, 0x4A];
const OUTAGE: Colour = [0xFF, 0x5D, 0x78];
const BATTERY: Colour = [0xEE, 0xC0, 0x4A];
const QUIET: Colour = [0x8B, 0x9D, 0xA1];

/// What it shows: a big line, a small one and the colour at its side.
#[derive(Clone, Debug, PartialEq)]
struct Said {
    big: String,
    small: String,
    tone: Colour,
}

fn say_it(now_is: &Summary, config: &Config) -> Said {
    let said = |big: String, small: String, tone| Said { big, small, tone };
    let Some(r) = now_is.reading.filter(|_| now_is.answers) else {
        return said(
            say!("Sin datos", "No data"),
            say!("El UPS no responde", "The UPS does not answer"),
            QUIET,
        );
    };
    let used = r.used(config.gauge.unwrap_or(1.0), config.power);
    let watts = (used / 100.0 * config.power.watts / 10.0).round() * 10.0;
    let uses = format!("≈ {watts:.0} W, {used:.0} %");
    match &now_is.open {
        Some(event) if event.kind == Kind::Outage => {
            let long = duration(now().saturating_sub(event.start));
            if r.output >= 50.0 {
                said(say!("Con batería", "On battery"), long, BATTERY)
            } else {
                said(say!("Sin energía", "No power"), long, OUTAGE)
            }
        }
        Some(event) if event.kind == Kind::Off => {
            said("0 V".into(), say!("Tomas apagadas", "Outlets off"), OUTAGE)
        }
        _ => {
            let raises = r.output > r.input;
            let tone = match (r.input, now_is.corrects) {
                (volts, _) if volts < config.limits.low => LOW,
                (volts, _) if volts > config.limits.high => HIGH,
                (_, true) => {
                    if raises {
                        LOW
                    } else {
                        HIGH
                    }
                }
                _ => NORMAL,
            };
            let big = if now_is.corrects {
                format!("{:.0} → {:.0} V", r.input, r.output)
            } else {
                format!("{:.0} V", r.input)
            };
            said(big, uses, tone)
        }
    }
}

struct Mini {
    window: HWND,
    /// The one of the icon: it opens the page and has the menu.
    tray: HWND,
    dir: PathBuf,
    /// What is drawn, and for how many dots per inch.
    drawn: Option<(Said, u32)>,
}

thread_local! {
    static MINI: RefCell<Option<Mini>> = const { RefCell::new(None) };
}

/// Shows it, hides it or draws it again, by what the user wants and what is going on. Once per second.
pub fn follow(tray: HWND, now: &Summary, config: &Config, dir: &Path) {
    let open = MINI.with_borrow(|mini| mini.as_ref().map(|m| m.window));
    let window = match (open, config.mini) {
        (Some(window), true) => window,
        (None, true) => {
            let window = create(dir);
            if window.is_null() {
                return;
            }
            MINI.set(Some(Mini {
                window,
                tray,
                dir: dir.into(),
                drawn: None,
            }));
            window
        }
        (_, false) => return close(),
    };
    let wanted = (say_it(now, config), unsafe { GetDpiForWindow(window) });
    let same = |mini: &Mini| mini.drawn.as_ref() == Some(&wanted);
    if !MINI.with_borrow(|mini| mini.as_ref().is_some_and(same)) {
        draw(window, &wanted.0, wanted.1);
        MINI.with_borrow_mut(|mini| {
            if let Some(mini) = mini {
                mini.drawn = Some(wanted);
            }
        });
    }
    // A game that takes the whole screen puts itself over the ones that were first.
    let how = SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE;
    unsafe {
        SetWindowPos(window, HWND_TOPMOST, 0, 0, 0, 0, how);
        ShowWindow(window, SW_SHOWNOACTIVATE);
    }
}

pub fn close() {
    if let Some(mini) = MINI.take() {
        unsafe { DestroyWindow(mini.window) };
    }
}

fn create(dir: &Path) -> HWND {
    let (left, top) = place(dir);
    unsafe {
        let (class, instance) = (wide(CLASS), GetModuleHandleW(null()));
        // The second time it is there already, and nothing happens.
        RegisterClassW(&WNDCLASSW {
            lpfnWndProc: Some(on_message),
            hInstance: instance,
            hCursor: LoadCursorW(null_mut(), IDC_ARROW),
            lpszClassName: class.as_ptr(),
            ..std::mem::zeroed()
        });
        // It never takes the keyboard from what is being used.
        CreateWindowExW(
            WS_EX_LAYERED | WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE,
            class.as_ptr(),
            null(),
            WS_POPUP,
            left,
            top,
            0,
            0,
            null_mut(),
            null_mut(),
            instance,
            null(),
        )
    }
}

/// Where it was left, if that screen is still there. Otherwise, up at the right.
fn place(dir: &Path) -> (i32, i32) {
    let saved = std::fs::read_to_string(dir.join(PLACE)).unwrap_or_default();
    let read = saved.trim().split_once(',');
    let read = read.and_then(|(left, top)| Some((left.parse().ok()?, top.parse().ok()?)));
    if let Some((left, top)) = read.filter(|place| is_seen(*place)) {
        return (left, top);
    }
    let mut desk = RECT::default();
    unsafe { SystemParametersInfoW(SPI_GETWORKAREA, 0, (&raw mut desk).cast(), 0) };
    let dots = |size: i32| size * unsafe { GetDpiForSystem() } as i32 / 96;
    (desk.right - dots(WIDE + AWAY.0), desk.top + dots(AWAY.1))
}

fn is_seen((left, top): (i32, i32)) -> bool {
    let middle = POINT {
        x: left.saturating_add(WIDE / 2),
        y: top.saturating_add(TALL / 2),
    };
    unsafe { !MonitorFromPoint(middle, MONITOR_DEFAULTTONULL).is_null() }
}

fn draw(window: HWND, said: &Said, dpi: u32) {
    let dots = |size: i32| size * dpi as i32 / 96;
    let size = SIZE {
        cx: dots(WIDE),
        cy: dots(TALL),
    };
    let Some(mut paper) = Paper::new(size.cx, size.cy) else {
        return;
    };
    // Each line in a channel of its own: how much a pixel has of it is what the text covers there.
    let how = DT_SINGLELINE | DT_VCENTER | DT_NOPREFIX;
    let line = |top, bottom| RECT {
        left: dots(16),
        top: dots(top),
        right: size.cx - dots(8),
        bottom: dots(bottom),
    };
    paper.write(&said.big, dots(25), 0x0000FF, line(7, 34), how);
    paper.write(&said.small, dots(15), 0x00FF00, line(33, 53), how);
    let radius = dots(9) as f32;
    let (half_wide, half_tall) = (size.cx as f32 / 2.0, size.cy as f32 / 2.0);
    let pixels = paper.pixels();
    for (i, pixel) in pixels.iter_mut().enumerate() {
        let (x, y) = (i as i32 % size.cx, i as i32 / size.cx);
        // How far it is from the round edge, which is softened over one pixel.
        let far = |at: i32, half: f32| ((at as f32 + 0.5 - half).abs() - half + radius).max(0.0);
        let edge = radius - far(x, half_wide).hypot(far(y, half_tall)) + 0.5;
        let covers = |shift: u32| (*pixel >> shift & 0xFF) as f32 / 255.0;
        let (big, small) = (covers(16), covers(8));
        let ground = if x < dots(5) { said.tone } else { PANEL };
        let alpha = edge.clamp(0.0, 1.0) * 0.95;
        let channel = |c: usize| {
            let mix = |from: f32, to: u8, k: f32| from + (f32::from(to) - from) * k;
            let ink = mix(mix(f32::from(ground[c]), INK[c], big), INK_2[c], small);
            (ink * alpha).round() as u32
        };
        *pixel = ((alpha * 255.0).round() as u32) << 24
            | channel(0) << 16
            | channel(1) << 8
            | channel(2);
    }
    let blend = BLENDFUNCTION {
        BlendOp: AC_SRC_OVER as u8,
        BlendFlags: 0,
        SourceConstantAlpha: 255,
        AlphaFormat: AC_SRC_ALPHA as u8,
    };
    let from = POINT { x: 0, y: 0 };
    let title = wide(&format!("VoltScope: {}, {}", said.big, said.small));
    unsafe {
        UpdateLayeredWindow(
            window,
            null_mut(),
            null(),
            &size,
            paper.dc(),
            &from,
            0,
            &blend,
            ULW_ALPHA,
        );
        SetWindowTextW(window, title.as_ptr());
    }
}

unsafe extern "system" fn on_message(window: HWND, message: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    let ask = |message: u32, l: LPARAM| {
        if let Some(tray) = MINI.with_borrow(|mini| mini.as_ref().map(|m| m.tray)) {
            unsafe { PostMessageW(tray, message, 0, l) };
        }
    };
    let move_to = |left: i32, top: i32| {
        let how = SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE;
        unsafe { SetWindowPos(window, null_mut(), left, top, 0, 0, how) };
    };
    match message {
        // It is taken from anywhere.
        WM_NCHITTEST => return HTCAPTION as LRESULT,
        WM_NCLBUTTONDBLCLK => ask(WM_WAKE, 0),
        WM_NCRBUTTONUP => ask(WM_TRAY, WM_CONTEXTMENU as LPARAM),
        // One that never has the keyboard only moves at the end, unless it is moved here.
        WM_MOVING => {
            let to = unsafe { &*(l as *const RECT) };
            move_to(to.left, to.top);
        }
        WM_EXITSIZEMOVE => {
            let mut at = RECT::default();
            unsafe { GetWindowRect(window, &mut at) };
            if let Some(dir) = folder() {
                let _ = std::fs::write(dir.join(PLACE), format!("{},{}\n", at.left, at.top)); // next time, the corner
            }
        }
        // The screen where it was may be gone.
        WM_DISPLAYCHANGE => {
            let mut at = RECT::default();
            unsafe { GetWindowRect(window, &mut at) };
            if let Some(dir) = folder().filter(|_| !is_seen((at.left, at.top))) {
                let (left, top) = place(&dir);
                move_to(left, top);
            }
        }
        WM_DPICHANGED => {} // the next second draws it in its new size
        _ => return unsafe { DefWindowProcW(window, message, w, l) },
    }
    0
}

fn folder() -> Option<PathBuf> {
    MINI.with_borrow(|mini| mini.as_ref().map(|m| m.dir.clone()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::answer::{Battery, Reading};
    use crate::events::Event;

    #[test]
    fn it_says_what_matters_in_two_lines() {
        let reading = |input, output, load| Reading {
            input,
            fault: input,
            output,
            load,
            hertz: 50.0,
            battery: Battery::Volts(13.7),
            temperature: 30.0,
            bits: 0,
        };
        let shown = |reading, open: Option<Kind>, corrects| {
            let now = Summary {
                reading,
                open: open.map(|kind| Event::new(kind, now())),
                corrects,
                answers: reading.is_some(),
                alarm: None,
            };
            let Said { big, small, tone } = say_it(&now, &Config::default());
            (big, small, tone)
        };
        let calm = shown(Some(reading(216.0, 216.0, 22.0)), None, false);
        assert_eq!(calm, ("216 V".into(), "≈ 270 W, 52 %".into(), NORMAL));
        let raised = shown(Some(reading(194.0, 222.0, 22.0)), Some(Kind::Low), true);
        assert_eq!((raised.0.as_str(), raised.2), ("194 → 222 V", LOW));
        // On the edge it is still being corrected.
        let edge = shown(Some(reading(204.0, 232.0, 22.0)), None, true);
        assert_eq!(edge.2, LOW);
        let alone = shown(Some(reading(0.0, 220.0, 22.0)), Some(Kind::Outage), false);
        assert_eq!((alone.0.as_str(), alone.2), ("Con batería", BATTERY));
        let dead = shown(Some(reading(0.0, 0.0, 0.0)), Some(Kind::Outage), false);
        assert_eq!((dead.0.as_str(), dead.2), ("Sin energía", OUTAGE));
        assert_eq!(shown(None, None, false).2, QUIET);
    }
}
