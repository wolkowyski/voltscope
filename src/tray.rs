//! Icon next to the clock: it shows the volts, opens the page, tells what happens, starts with Windows
//! if asked to, and closes voltscope.

use std::cell::RefCell;
use std::ptr::{null, null_mut};
use std::sync::OnceLock;

use windows_sys::Win32::Foundation::{HWND, LPARAM, LRESULT, POINT, WPARAM};
use windows_sys::Win32::System::Com::{COINIT_APARTMENTTHREADED, CoInitializeEx};
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::System::Registry::{
    HKEY_CURRENT_USER, REG_SZ, RegDeleteKeyValueW, RegSetKeyValueW,
};
use windows_sys::Win32::UI::HiDpi::{GetDpiForSystem, GetSystemMetricsForDpi};
use windows_sys::Win32::UI::Shell::{
    NIF_ICON, NIF_INFO, NIF_MESSAGE, NIF_SHOWTIP, NIF_TIP, NIIF_NOSOUND, NIM_ADD, NIM_DELETE,
    NIM_MODIFY, NIM_SETVERSION, NOTIFYICON_VERSION_4, NOTIFYICONDATAW, Shell_NotifyIconW,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    AllowSetForegroundWindow, AppendMenuW, CreatePopupMenu, CreateWindowExW, DefWindowProcW,
    DestroyIcon, DestroyMenu, DestroyWindow, DispatchMessageW, FindWindowW, GetCursorPos,
    GetMessageW, GetWindowThreadProcessId, HICON, LoadIconW, MB_ICONERROR, MF_CHECKED, MF_GRAYED,
    MF_SEPARATOR, MF_STRING, MSG, MessageBoxW, PostMessageW, PostQuitMessage, RegisterClassW,
    RegisterWindowMessageW, SM_CXSMICON, SetForegroundWindow, SetMenuDefaultItem, SetTimer,
    TPM_RIGHTBUTTON, TrackPopupMenu, TranslateMessage, WM_APP, WM_COMMAND, WM_CONTEXTMENU,
    WM_DESTROY, WM_ENDSESSION, WM_TIMER, WM_USER, WNDCLASSW,
};

use crate::collector::{Hub, Summary, now};
use crate::events::Kind;
use crate::notices::{Notice, duration};
use crate::ups::Order;
use crate::win::{registry_number, registry_string, show, wide};
use crate::{badge, dates, mini, say, window};

pub const WM_TRAY: u32 = WM_APP + 1;
/// Somebody started the program again: they want to see it.
pub const WM_WAKE: u32 = WM_APP + 2;
const NIN_SELECT: u32 = WM_USER;
const NIN_KEYSELECT: u32 = WM_USER + 1;
/// Someone clicked on a notice.
const NIN_BALLOONUSERCLICK: u32 = WM_USER + 5;
/// Resource number in assets/voltscope.rc.
const ICON: usize = 1;
const OPEN: usize = 1;
const AUTOSTART: usize = 2;
const EXIT: usize = 3;
const FIGURE: usize = 4;
const NOTICES: usize = 5;
const BROWSER: usize = 6;
const MINI: usize = 7;
const ALARM: usize = 8;
/// Milliseconds: an outage has to be told soon.
const PACE: u32 = 1000;
/// Explorer remembers how the taskbar was chosen here.
pub const COLOURS: &str = r"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize";
/// Class of the hidden window, whose title is the address of the page, and the name of the icon.
const NAME: &str = "VoltScope";
const RUN_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";

struct Tray {
    hub: &'static Hub,
    url: String,
    /// Sent by Windows when Explorer restarts and every icon has to be added again.
    taskbar_created: u32,
}

static TRAY: OnceLock<Tray> = OnceLock::new();

thread_local! {
    /// The figure that is drawn on the icon, with what it depends on. Only its thread draws it.
    static DRAWN: RefCell<Option<(String, bool, HICON)>> = const { RefCell::new(None) };
}

/// Asks the one that is already measuring there to show its window. False if it cannot: it is an older one.
pub fn wake(url: &str) -> bool {
    unsafe {
        let window = FindWindowW(wide(NAME).as_ptr(), wide(url).as_ptr());
        if window.is_null() {
            return false;
        }
        // Only the program that the user has just started can let another one come to the front.
        let mut process = 0;
        GetWindowThreadProcessId(window, &mut process);
        AllowSetForegroundWindow(process);
        PostMessageW(window, WM_WAKE, 0, 0) != 0
    }
}

/// Blocks until the user chooses to exit. `opens`: with its window. `welcome` says where the icon is, on the first run.
pub fn run(hub: &'static Hub, url: String, opens: bool, welcome: bool) {
    unsafe {
        CoInitializeEx(null(), COINIT_APARTMENTTHREADED as u32); // what the window is made with needs it
        let title = wide(&url);
        let taskbar_created = RegisterWindowMessageW(wide("TaskbarCreated").as_ptr());
        let _ = TRAY.set(Tray {
            hub,
            url,
            taskbar_created,
        });
        let class = wide(NAME);
        let instance = GetModuleHandleW(null());
        RegisterClassW(&WNDCLASSW {
            lpfnWndProc: Some(on_message),
            hInstance: instance,
            lpszClassName: class.as_ptr(),
            ..std::mem::zeroed()
        });
        // Never shown, but a normal window: message-only ones are not told about a shutdown.
        let window = CreateWindowExW(
            0,
            class.as_ptr(),
            title.as_ptr(),
            0,
            0,
            0,
            0,
            0,
            null_mut(),
            null_mut(),
            instance,
            null(),
        );
        add_icon(window);
        if welcome {
            let text = say!(
                "Queda junto al reloj. Desde allí se puede abrir o cerrar.",
                "It stays next to the clock. You can open it or close it from there."
            );
            let title = say!("VoltScope está midiendo", "VoltScope is measuring");
            tell(window, &Notice { title, text }, false);
        }
        SetTimer(window, 1, PACE, None);
        if opens {
            PostMessageW(window, WM_WAKE, 0, 0);
        }
        let mut message: MSG = std::mem::zeroed();
        while GetMessageW(&mut message, null_mut(), 0, 0) > 0 {
            TranslateMessage(&message);
            DispatchMessageW(&message);
        }
    }
}

pub fn show_error(text: &str) {
    let (text, title) = (wide(text), wide(NAME));
    unsafe { MessageBoxW(null_mut(), text.as_ptr(), title.as_ptr(), MB_ICONERROR) };
}

fn copy(field: &mut [u16], text: &str) {
    let text = wide(text);
    let len = text.len().min(field.len() - 1);
    field[..len].copy_from_slice(&text[..len]);
}

fn icon_data(window: HWND, flags: u32) -> NOTIFYICONDATAW {
    let mut data: NOTIFYICONDATAW = unsafe { std::mem::zeroed() };
    data.cbSize = std::mem::size_of::<NOTIFYICONDATAW>() as u32;
    data.hWnd = window;
    data.uID = 1;
    data.uFlags = flags;
    data
}

/// A notice of Windows, over the clock. `quiet`: without its sound.
fn tell(window: HWND, notice: &Notice, quiet: bool) {
    let mut data = icon_data(window, NIF_INFO);
    copy(&mut data.szInfoTitle, &notice.title);
    copy(&mut data.szInfo, &notice.text);
    data.dwInfoFlags = if quiet { NIIF_NOSOUND } else { 0 };
    unsafe { Shell_NotifyIconW(NIM_MODIFY, &data) };
}

/// The icon of the program.
pub fn plain_icon() -> HICON {
    unsafe { LoadIconW(GetModuleHandleW(null()), ICON as *const u16) }
}

/// The volts as an icon, or the one of the program if there is nothing to show or the user prefers
/// it. None if it is the one that is already there.
fn new_icon(volts: Option<f64>) -> Option<HICON> {
    let text = volts.map(|v| format!("{v:.0}")).unwrap_or_default();
    let on_light = registry_number(COLOURS, "SystemUsesLightTheme") == Some(1);
    DRAWN.with_borrow_mut(|drawn| {
        let same = |(t, light, _): &(String, bool, HICON)| *t == text && *light == on_light;
        if drawn.as_ref().is_some_and(same) {
            return None;
        }
        let size = unsafe { GetSystemMetricsForDpi(SM_CXSMICON, GetDpiForSystem()) };
        let shown = !text.is_empty();
        let figure = shown.then(|| badge::icon(&text, size, on_light)).flatten();
        let old = drawn.replace((text, on_light, figure.unwrap_or(null_mut())));
        if let Some((.., old)) = old.filter(|(.., old)| !old.is_null()) {
            unsafe { DestroyIcon(old) }; // Explorer has its own copy
        }
        Some(figure.unwrap_or_else(plain_icon))
    })
}

/// What is happening, in one line.
fn line(now_is: &Summary) -> String {
    let Some(r) = now_is.reading.filter(|_| now_is.answers) else {
        return say!("El UPS no responde", "The UPS does not answer");
    };
    let (volts, output) = (r.input, r.output);
    let after = if now_is.corrects {
        say!(". Salida {output:.0} V", ". {output:.0} V go out")
    } else {
        String::new()
    };
    let kind = now_is.open.as_ref().map(|e| e.kind);
    let since = now_is.open.as_ref().map_or(0, |e| e.start);
    let long = duration(now().saturating_sub(since));
    match kind {
        Some(Kind::Outage) => say!("Sin energía hace {long}", "No power for {long}"),
        Some(Kind::Low) => say!(
            "{volts:.0} V, baja hace {long}{after}",
            "{volts:.0} V, low for {long}{after}"
        ),
        Some(Kind::High) => say!(
            "{volts:.0} V, alta hace {long}{after}",
            "{volts:.0} V, high for {long}{after}"
        ),
        Some(Kind::Off) => say!(
            "{volts:.0} V, tomas apagadas hace {long}",
            "{volts:.0} V, outlets off for {long}"
        ),
        // The UPS lets go of the voltage later than it takes it: meanwhile it is not a normal one.
        _ if now_is.corrects => say!(
            "{volts:.0} V, en el límite{after}",
            "{volts:.0} V, on the edge{after}"
        ),
        // Nothing that the icon has to tell.
        None
        | Some(Kind::Boost | Kind::Trim | Kind::Load | Kind::Glitch | Kind::Died | Kind::Silent) => {
            say!(
                "{volts:.0} V, tensión normal",
                "{volts:.0} V, normal voltage"
            )
        }
    }
}

fn add_icon(window: HWND) {
    let mut data = icon_data(window, NIF_ICON | NIF_MESSAGE | NIF_TIP | NIF_SHOWTIP);
    data.uCallbackMessage = WM_TRAY;
    data.hIcon = plain_icon();
    DRAWN.set(None);
    copy(&mut data.szTip, NAME);
    data.Anonymous.uVersion = NOTIFYICON_VERSION_4;
    unsafe {
        Shell_NotifyIconW(NIM_ADD, &data);
        Shell_NotifyIconW(NIM_SETVERSION, &data); // version 4 also reports the keyboard
    }
}

unsafe extern "system" fn on_message(window: HWND, message: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    let Some(tray) = TRAY.get() else {
        return unsafe { DefWindowProcW(window, message, w, l) };
    };
    let open = || window::open(&tray.url, tray.hub.folder());
    let flip = |name: &str, on: bool| {
        let _ = tray
            .hub
            .set_config(&format!("{name}={}", if on { "off" } else { "on" }));
    };
    match message {
        WM_TRAY => match l as u32 & 0xFFFF {
            NIN_SELECT | NIN_KEYSELECT | NIN_BALLOONUSERCLICK => open(),
            WM_CONTEXTMENU => show_menu(window, tray.hub),
            _ => {}
        },
        WM_WAKE => open(),
        WM_COMMAND => match w & 0xFFFF {
            OPEN => open(),
            BROWSER => show(&tray.url),
            AUTOSTART => set_autostart(!autostart()),
            FIGURE => flip("plain_icon", tray.hub.config().plain_icon),
            NOTICES => flip("notices", tray.hub.config().notices),
            MINI => flip("mini", tray.hub.config().mini),
            ALARM => turn_alarm(tray.hub),
            EXIT => {
                unsafe { DestroyWindow(window) };
            }
            _ => {}
        },
        WM_TIMER => {
            let mut data = icon_data(window, NIF_TIP | NIF_SHOWTIP);
            let now = tray.hub.summary();
            copy(&mut data.szTip, &line(&now));
            let input = now.reading.map(|r| r.input);
            let shown = input.filter(|_| !tray.hub.config().plain_icon);
            if let Some(icon) = new_icon(shown) {
                data.uFlags |= NIF_ICON;
                data.hIcon = icon;
            }
            unsafe { Shell_NotifyIconW(NIM_MODIFY, &data) };
            mini::follow(window, &now, &tray.hub.config(), tray.hub.folder());
            if let Some(notice) = tray.hub.next_notice() {
                let quiet = tray.hub.config().is_quiet(dates::minute());
                tell(window, &notice, quiet);
            }
        }
        WM_ENDSESSION if w != 0 => tray.hub.close(),
        WM_DESTROY => {
            window::close();
            mini::close();
            tray.hub.close();
            unsafe {
                Shell_NotifyIconW(NIM_DELETE, &icon_data(window, 0));
                PostQuitMessage(0);
            }
        }
        m if m == tray.taskbar_created => add_icon(window),
        _ => return unsafe { DefWindowProcW(window, message, w, l) },
    }
    0
}

/// Silences the alarm of the UPS or brings it back. It takes up to some seconds: the icon does not wait for it.
fn turn_alarm(hub: &'static Hub) {
    let Some(on) = hub.summary().alarm else {
        return;
    };
    std::thread::spawn(move || {
        if let Err(text) = hub.order(Order::Alarm(!on)) {
            let title = say!("La alarma no cambió", "The alarm did not change");
            hub.say(Notice { title, text });
        }
    });
}

fn show_menu(window: HWND, hub: &Hub) {
    let (now, config) = (hub.summary(), hub.config());
    unsafe {
        let menu = CreatePopupMenu();
        let item = |id: usize, text: &str, flags: u32| {
            AppendMenuW(menu, MF_STRING | flags, id, wide(text).as_ptr());
        };
        let checked = |on: bool| if on { MF_CHECKED } else { 0 };
        let separate = || AppendMenuW(menu, MF_SEPARATOR, 0, null());
        item(0, &line(&now), MF_GRAYED);
        separate();
        item(OPEN, &say!("Abrir VoltScope", "Open VoltScope"), 0);
        item(
            BROWSER,
            &say!("Abrir en el navegador", "Open in the browser"),
            0,
        );
        separate();
        item(
            MINI,
            &say!(
                "Mini ventana siempre visible",
                "Small window, always visible"
            ),
            checked(config.mini),
        );
        item(
            FIGURE,
            &say!(
                "Mostrar los volts en el ícono",
                "Show the volts on the icon"
            ),
            checked(!config.plain_icon),
        );
        item(
            NOTICES,
            &say!(
                "Avisar de cortes y tensión anormal",
                "Tell me about outages and unusual voltage"
            ),
            checked(config.notices),
        );
        if let Some(on) = now.alarm {
            let text = say!(
                "Silenciar la alarma del UPS",
                "Silence the alarm of the UPS"
            );
            item(ALARM, &text, checked(!on));
        }
        item(
            AUTOSTART,
            &say!("Iniciar con Windows", "Start with Windows"),
            checked(autostart()),
        );
        separate();
        item(EXIT, &say!("Salir", "Exit"), 0);
        SetMenuDefaultItem(menu, OPEN as u32, 0);
        let mut at = POINT { x: 0, y: 0 };
        GetCursorPos(&mut at);
        SetForegroundWindow(window); // without this the menu stays open when clicking elsewhere
        TrackPopupMenu(menu, TPM_RIGHTBUTTON, at.x, at.y, 0, window, null());
        DestroyMenu(menu);
    }
}

// ---------- start with Windows ----------

/// Off until the user turns it on. Only counts if it points to this very file.
pub fn autostart() -> bool {
    registry_string(HKEY_CURRENT_USER, RUN_KEY, NAME) == Some(autostart_command())
}

fn autostart_command() -> String {
    let exe = std::env::current_exe().unwrap_or_default();
    format!("\"{}\" --background", exe.display())
}

pub fn set_autostart(on: bool) {
    let (key, value) = (wide(RUN_KEY), wide(NAME));
    unsafe {
        if on {
            let command = wide(&autostart_command());
            RegSetKeyValueW(
                HKEY_CURRENT_USER,
                key.as_ptr(),
                value.as_ptr(),
                REG_SZ,
                command.as_ptr().cast(),
                std::mem::size_of_val(&command[..]) as u32,
            );
        } else {
            RegDeleteKeyValueW(HKEY_CURRENT_USER, key.as_ptr(), value.as_ptr());
        }
    }
}
