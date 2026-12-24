//! The window of VoltScope. The page is drawn by WebView2, the part of Edge that Windows 11 brings for programs: there are
//! no tabs and no address, and closing it does not stop the measuring.
//!
//! WebView2 is a set of COM interfaces. Only what is used of them is here, by its place in their tables (WebView2.h). They
//! never change: every program that was built with an old one has to go on working. Everything happens in the thread of the
//! icon, which is the one that hears the messages.

use std::cell::RefCell;
use std::ffi::c_void;
use std::path::{Path, PathBuf};
use std::ptr::{null, null_mut};
use std::sync::Once;
use std::sync::atomic::{AtomicU32, Ordering};

use windows_sys::Win32::Foundation::{HWND, LPARAM, LRESULT, RECT, WPARAM};
use windows_sys::Win32::Graphics::Dwm::{
    DWMWA_CAPTION_COLOR, DWMWA_USE_IMMERSIVE_DARK_MODE, DwmSetWindowAttribute,
};
use windows_sys::Win32::Graphics::Gdi::CreateSolidBrush;
use windows_sys::Win32::System::Com::CoTaskMemFree;
use windows_sys::Win32::System::LibraryLoader::{
    GetModuleHandleW, GetProcAddress, LOAD_WITH_ALTERED_SEARCH_PATH, LoadLibraryExW,
};
use windows_sys::Win32::System::Registry::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};
use windows_sys::Win32::UI::HiDpi::GetDpiForSystem;
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CW_USEDEFAULT, CreateWindowExW, DefWindowProcW, DestroyWindow, GetClientRect,
    GetWindowPlacement, IDC_ARROW, IsIconic, LoadCursorW, MINMAXINFO, RegisterClassW,
    SIZE_MINIMIZED, SPI_GETWORKAREA, SW_RESTORE, SW_SHOWMAXIMIZED, SW_SHOWNORMAL, SWP_NOACTIVATE,
    SWP_NOZORDER, SetForegroundWindow, SetWindowPlacement, SetWindowPos, SetWindowTextW,
    ShowWindow, SystemParametersInfoW, WINDOWPLACEMENT, WM_DESTROY, WM_DPICHANGED,
    WM_GETMINMAXINFO, WM_MOVE, WM_SETFOCUS, WM_SIZE, WNDCLASSW, WS_OVERLAPPEDWINDOW,
};
use windows_sys::core::{GUID, HRESULT};

use crate::tray::{COLOURS, plain_icon};
use crate::win::{from_wide, registry_number, registry_string, show, wide};

const CLASS: &str = "VoltScope page";
/// Where it was the last time, and what WebView2 keeps.
const PLACE: &str = "window.txt";
const KEPT: &str = "webview";
/// What is behind everything on the page, dark and light: `--desk` in web/style/base.css.
const DARK: [u8; 3] = [0x0C, 0x17, 0x1B];
const LIGHT: [u8; 3] = [0xE3, 0xEA, 0xE7];
/// The first time, and the least that it can be, for a screen at 100 %.
const SIZE: (i32, i32) = (1360, 900);
const LEAST: (i32, i32) = (380, 480);

/// Where Edge writes down which WebView2 there is, for everybody or for this user.
const RUNTIME: &str = r"Microsoft\EdgeUpdate\ClientState\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}";
/// `(check for a running one, 0: the installed one, its folder, options, what to do when it is ready)`. It is what the loader of
/// Microsoft calls, and the open ones (OpenWebView2Loader, webview, Wails).
type Create = unsafe extern "system" fn(bool, i32, *const u16, Object, Object) -> HRESULT;

type Object = *mut c_void;

/// Calls the function that is at that place of the table of an object.
macro_rules! call {
    ($object:expr, $place:expr $(, $value:expr => $kind:ty)*) => {{
        let object: Object = $object;
        let table = *object.cast::<*const *const c_void>();
        let run: unsafe extern "system" fn(Object $(, $kind)*) -> HRESULT =
            std::mem::transmute(*table.add($place));
        run(object $(, $value)*)
    }};
}

/// An object of COM that is let go when nobody uses it.
struct Com(Object);

impl Clone for Com {
    fn clone(&self) -> Self {
        unsafe { call!(self.0, 1) };
        Self(self.0)
    }
}

impl Drop for Com {
    fn drop(&mut self) {
        unsafe { call!(self.0, 2) };
    }
}

impl Com {
    /// What a function gives through its last argument.
    fn given(get: impl FnOnce(*mut Object) -> HRESULT) -> Option<Self> {
        let mut object = null_mut();
        (get(&mut object) >= 0 && !object.is_null()).then_some(Self(object))
    }
}

/// A text that a function gives, and that has to be freed.
fn text(get: impl FnOnce(*mut *mut u16) -> HRESULT) -> String {
    let mut found: *mut u16 = null_mut();
    if get(&mut found) < 0 || found.is_null() {
        return String::new();
    }
    unsafe {
        let length = (0..).take_while(|i| *found.add(*i) != 0).count();
        let text = from_wide(std::slice::from_raw_parts(found, length));
        CoTaskMemFree(found.cast());
        text
    }
}

/// What WebView2 calls when something is ready or happens. All of them have the same shape: the result or who says it, and
/// what comes with it.
#[repr(C)]
struct Handler {
    table: *const Table,
    count: AtomicU32,
    iid: GUID,
    run: Box<dyn Fn(isize, Object)>,
}

#[repr(C)]
struct Table {
    query: unsafe extern "system" fn(*mut Handler, *const GUID, *mut Object) -> HRESULT,
    add: unsafe extern "system" fn(*mut Handler) -> u32,
    release: unsafe extern "system" fn(*mut Handler) -> u32,
    invoke: unsafe extern "system" fn(*mut Handler, isize, Object) -> HRESULT,
}

static TABLE: Table = Table {
    query,
    add,
    release,
    invoke,
};

fn same(a: &GUID, b: &GUID) -> bool {
    (a.data1, a.data2, a.data3, a.data4) == (b.data1, b.data2, b.data3, b.data4)
}

unsafe extern "system" fn query(this: *mut Handler, iid: *const GUID, out: *mut Object) -> HRESULT {
    const UNKNOWN: GUID = GUID::from_u128(0x00000000_0000_0000_C000_000000000046);
    const NO_INTERFACE: HRESULT = 0x8000_4002_u32 as HRESULT;
    unsafe {
        if same(&*iid, &UNKNOWN) || same(&*iid, &(*this).iid) {
            add(this);
            *out = this.cast();
            return 0;
        }
        *out = null_mut();
    }
    NO_INTERFACE
}
unsafe extern "system" fn add(this: *mut Handler) -> u32 {
    unsafe { (*this).count.fetch_add(1, Ordering::Relaxed) + 1 }
}
unsafe extern "system" fn release(this: *mut Handler) -> u32 {
    unsafe {
        let left = (*this).count.fetch_sub(1, Ordering::AcqRel) - 1;
        if left == 0 {
            drop(Box::from_raw(this));
        }
        left
    }
}
unsafe extern "system" fn invoke(this: *mut Handler, first: isize, second: Object) -> HRESULT {
    unsafe { ((*this).run)(first, second) };
    0
}

fn when(iid: u128, run: impl Fn(isize, Object) + 'static) -> Com {
    let handler = Handler {
        table: &TABLE,
        count: AtomicU32::new(1),
        iid: GUID::from_u128(iid),
        run: Box::new(run),
    };
    Com(Box::into_raw(Box::new(handler)).cast())
}

/// The window that is open, and what draws in it once it is ready.
struct Shown {
    window: HWND,
    dir: PathBuf,
    controller: Option<Com>,
}

thread_local! {
    static SHOWN: RefCell<Option<Shown>> = const { RefCell::new(None) };
}

fn window() -> Option<HWND> {
    SHOWN.with_borrow(|shown| shown.as_ref().map(|s| s.window))
}
fn controller() -> Option<Com> {
    SHOWN.with_borrow(|shown| shown.as_ref()?.controller.clone())
}

/// What creates a WebView2, if this Windows has it.
fn creator() -> Option<Create> {
    let places = [
        (HKEY_LOCAL_MACHINE, r"SOFTWARE\WOW6432Node\"),
        (HKEY_CURRENT_USER, r"SOFTWARE\"),
    ];
    let mut folders = places.iter().filter_map(|(root, start)| {
        registry_string(*root, &format!("{start}{RUNTIME}"), "EBWebView")
    });
    let library = folders.find_map(|folder| {
        let path = Path::new(&folder).join(r"EBWebView\x64\EmbeddedBrowserWebView.dll");
        path.is_absolute().then_some(path).filter(|p| p.exists())
    })?;
    unsafe {
        let library = wide(&library.to_string_lossy());
        let library = LoadLibraryExW(library.as_ptr(), null_mut(), LOAD_WITH_ALTERED_SEARCH_PATH);
        if library.is_null() {
            return None;
        }
        let name = c"CreateWebViewEnvironmentWithOptionsInternal";
        let found = GetProcAddress(library, name.as_ptr().cast())?;
        Some(std::mem::transmute::<
            unsafe extern "system" fn() -> isize,
            Create,
        >(found))
    }
}

/// Shows the page in its window, which comes to the front if it is already open. Without WebView2, in the browser.
pub fn open(url: &str, dir: &Path) {
    if let Some(window) = window() {
        unsafe {
            if IsIconic(window) != 0 {
                ShowWindow(window, SW_RESTORE);
            }
            SetForegroundWindow(window);
        }
        return;
    }
    if !creator().is_some_and(|create| begin(create, url, dir)) {
        show(url);
    }
}

pub fn close() {
    if let Some(window) = window() {
        unsafe { DestroyWindow(window) };
    }
}

/// Opens the window at once, and WebView2 comes to it when it is ready.
fn begin(create: Create, url: &str, dir: &Path) -> bool {
    const ENVIRONMENT: u128 = 0x4e8a3389_c9d8_4bd2_b6b5_124fee6cc14d;
    const CONTROLLER: u128 = 0x6c4819f3_c9b7_4260_8127_c9f5bde7f68c;
    let window = frame(dir);
    if window.is_null() {
        return false;
    }
    SHOWN.set(Some(Shown {
        window,
        dir: dir.into(),
        controller: None,
    }));
    // It may be closed, and even opened again, before it is ready.
    let url: std::rc::Rc<str> = url.into();
    let give_up = move |url: &str| {
        if self::window() == Some(window) {
            close();
            show(url);
        }
    };
    let ready = when(ENVIRONMENT, move |result, environment| {
        if (result as HRESULT) < 0 || environment.is_null() {
            return give_up(&url);
        }
        let page = url.clone();
        let ready = when(CONTROLLER, move |result, controller| {
            if (result as HRESULT) < 0 || controller.is_null() {
                return give_up(&page);
            }
            unsafe { call!(controller, 1) };
            fill(window, Com(controller), &page);
        });
        let asked = unsafe { call!(environment, 3, window => HWND, ready.0 => Object) };
        if asked < 0 {
            give_up(&url);
        }
    });
    let kept = wide(&dir.join(KEPT).to_string_lossy());
    let asked = unsafe { create(true, 0, kept.as_ptr(), null_mut(), ready.0) };
    if asked < 0 {
        close();
    }
    asked >= 0
}

/// Puts the page in the window.
fn fill(window: HWND, controller: Com, url: &str) {
    const NEW_WINDOW: u128 = 0xd4c185fe_c81c_4989_97af_2d3fa7ab5651;
    const NAVIGATION: u128 = 0x9adbe429_f36d_432b_9ddc_f8881fbd76e3;
    const TITLE: u128 = 0xf5f2b923_953e_4042_9f95_f3a118e1afd4;
    const MESSAGE: u128 = 0x57213f19_00e6_49fa_8e07_898ea01ecbd2;
    const FAILED: u128 = 0x79e0aea4_990b_42d9_aa1d_0fcc2e5bc7f1;
    let still = SHOWN.with_borrow_mut(|shown| match shown {
        Some(shown) if shown.window == window => {
            shown.controller = Some(controller.clone());
            true
        }
        _ => false,
    });
    unsafe {
        let web = Com::given(|web| call!(controller.0, 25, web => *mut Object));
        let Some(web) = web.filter(|_| still) else {
            call!(controller.0, 24);
            return;
        };
        backdrop(&controller);
        if let Some(settings) = Com::given(|s| call!(web.0, 3, s => *mut Object)) {
            call!(settings.0, 10, 0 => i32); // the bar that says where a link goes
            call!(settings.0, 12, i32::from(cfg!(debug_assertions)) => i32); // the tools of a developer
            call!(settings.0, 14, i32::from(cfg!(debug_assertions)) => i32); // the menu of a browser
            call!(settings.0, 16, 0 => i32); // objects of this program: there are none
        }
        let mut token = 0i64;
        let mut hear = |place: usize, handler: Com| {
            call!(web.0, place, handler.0 => Object, &mut token => *mut i64);
        };
        // Only its own page is shown here. The rest is for the browser.
        let own = format!("{url}/");
        hear(
            7,
            when(NAVIGATION, move |_, event| {
                let to = text(|t| call!(event, 3, t => *mut *mut u16));
                if !to.starts_with(&own) {
                    call!(event, 8, 1 => i32);
                    outside(&to);
                }
            }),
        );
        hear(
            44,
            when(NEW_WINDOW, |_, event| {
                call!(event, 6, 1 => i32);
                outside(&text(|t| call!(event, 3, t => *mut *mut u16)));
            }),
        );
        hear(
            46,
            when(TITLE, move |web, _| {
                let title = text(|t| call!(web as Object, 48, t => *mut *mut u16));
                SetWindowTextW(window, wide(&title).as_ptr());
            }),
        );
        hear(
            34,
            when(MESSAGE, move |_, event| {
                let theme = text(|t| call!(event, 5, t => *mut *mut u16));
                paint(window, if theme == "dark" { DARK } else { LIGHT });
            }),
        );
        hear(
            25,
            when(FAILED, |web, event| {
                let mut kind = 0i32;
                call!(event, 3, &mut kind => *mut i32);
                match kind {
                    0 => close(), // the whole browser is gone: the icon opens another one
                    1 => {
                        call!(web as Object, 31);
                    }
                    _ => {} // it goes on by itself
                }
            }),
        );
        fit(window, &controller);
        call!(web.0, 5, wide(url).as_ptr() => *const u16);
        call!(controller.0, 12, 0 => i32);
    }
}

/// What is not of this program is opened by the browser, and only if it is a page.
fn outside(url: &str) {
    if ["https://", "http://"]
        .iter()
        .any(|start| url.starts_with(start))
    {
        show(url);
    }
}

/// The one of Windows, until the page says which one it has.
fn desk() -> [u8; 3] {
    if registry_number(COLOURS, "AppsUseLightTheme") == Some(0) {
        DARK
    } else {
        LIGHT
    }
}

/// Until the page is there, its colour and not white.
fn backdrop(controller: &Com) {
    const CONTROLLER_2: GUID = GUID::from_u128(0xc979903e_d4ca_4228_92eb_47ee3fa96eab);
    #[repr(C)]
    struct Colour([u8; 4]);
    let [r, g, b] = desk();
    unsafe {
        let second =
            Com::given(|c| call!(controller.0, 0, &CONTROLLER_2 => *const GUID, c => *mut Object));
        if let Some(second) = second {
            call!(second.0, 27, Colour([255, r, g, b]) => Colour);
        }
    }
}

fn paint(window: HWND, [r, g, b]: [u8; 3]) {
    let set = |what: i32, value: u32| unsafe {
        DwmSetWindowAttribute(window, what as u32, (&raw const value).cast(), 4)
    };
    set(DWMWA_CAPTION_COLOR, u32::from_le_bytes([r, g, b, 0]));
    set(DWMWA_USE_IMMERSIVE_DARK_MODE, u32::from(g < 128)); // the colour of its text and its buttons
}

fn fit(window: HWND, controller: &Com) {
    let mut room = RECT::default();
    unsafe {
        GetClientRect(window, &mut room);
        call!(controller.0, 6, room => RECT);
    }
}

/// The window itself, where it was the last time.
fn frame(dir: &Path) -> HWND {
    unsafe {
        let (class, instance) = (wide(CLASS), GetModuleHandleW(null()));
        static KNOWN: Once = Once::new();
        KNOWN.call_once(|| {
            let [r, g, b] = desk();
            RegisterClassW(&WNDCLASSW {
                lpfnWndProc: Some(on_message),
                hInstance: instance,
                hIcon: plain_icon(),
                hCursor: LoadCursorW(null_mut(), IDC_ARROW),
                hbrBackground: CreateSolidBrush(u32::from_le_bytes([r, g, b, 0])),
                lpszClassName: class.as_ptr(),
                ..std::mem::zeroed()
            });
        });
        let window = CreateWindowExW(
            0,
            class.as_ptr(),
            wide("VoltScope").as_ptr(),
            WS_OVERLAPPEDWINDOW,
            CW_USEDEFAULT,
            CW_USEDEFAULT,
            CW_USEDEFAULT,
            CW_USEDEFAULT,
            null_mut(),
            null_mut(),
            instance,
            null(),
        );
        if window.is_null() {
            return window;
        }
        paint(window, desk());
        let saved = std::fs::read_to_string(dir.join(PLACE)).unwrap_or_default();
        let (place, whole) = placed(&saved).unwrap_or_else(|| (middle(), false));
        // If that screen is not there any more, Windows brings it to one that is.
        SetWindowPlacement(
            window,
            &WINDOWPLACEMENT {
                length: size_of::<WINDOWPLACEMENT>() as u32,
                showCmd: if whole {
                    SW_SHOWMAXIMIZED
                } else {
                    SW_SHOWNORMAL
                } as u32,
                rcNormalPosition: place,
                ..std::mem::zeroed()
            },
        );
        SetForegroundWindow(window);
        window
    }
}

/// `left,top,right,bottom,0 or 1`: the last one, if it took the whole screen.
fn placed(text: &str) -> Option<(RECT, bool)> {
    let numbers: Option<Vec<i32>> = text.trim().split(',').map(|n| n.parse().ok()).collect();
    let &[left, top, right, bottom, whole] = &numbers?[..] else {
        return None;
    };
    let place = RECT {
        left,
        top,
        right,
        bottom,
    };
    let fits = right.checked_sub(left)? >= LEAST.0 && bottom.checked_sub(top)? >= LEAST.1;
    fits.then_some((place, whole == 1))
}

/// In the middle of the screen, with some room around.
fn middle() -> RECT {
    let mut desk = RECT::default();
    unsafe { SystemParametersInfoW(SPI_GETWORKAREA, 0, (&raw mut desk).cast(), 0) };
    let dots = |size: i32| size * unsafe { GetDpiForSystem() } as i32 / 96;
    let (wide, tall) = (desk.right - desk.left, desk.bottom - desk.top);
    let (w, h) = (
        dots(SIZE.0).min(wide * 9 / 10),
        dots(SIZE.1).min(tall * 9 / 10),
    );
    let (left, top) = (desk.left + (wide - w) / 2, desk.top + (tall - h) / 2);
    RECT {
        left,
        top,
        right: left + w,
        bottom: top + h,
    }
}

unsafe extern "system" fn on_message(window: HWND, message: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    match message {
        WM_SIZE => {
            if let Some(controller) = controller() {
                // The page stops drawing while nobody can see it.
                let seen = w as u32 != SIZE_MINIMIZED;
                unsafe { call!(controller.0, 4, i32::from(seen) => i32) };
                if seen {
                    fit(window, &controller);
                }
            }
        }
        WM_MOVE => {
            if let Some(controller) = controller() {
                unsafe { call!(controller.0, 23) };
            }
        }
        WM_SETFOCUS => {
            if let Some(controller) = controller() {
                unsafe { call!(controller.0, 12, 0 => i32) };
            }
        }
        WM_GETMINMAXINFO => {
            let dots = |size: i32| size * unsafe { GetDpiForSystem() } as i32 / 96;
            let least = unsafe { &mut (*(l as *mut MINMAXINFO)).ptMinTrackSize };
            (least.x, least.y) = (dots(LEAST.0), dots(LEAST.1));
        }
        WM_DPICHANGED => {
            let to = unsafe { &*(l as *const RECT) };
            let (wide, tall) = (to.right - to.left, to.bottom - to.top);
            let how = SWP_NOZORDER | SWP_NOACTIVATE;
            unsafe { SetWindowPos(window, null_mut(), to.left, to.top, wide, tall, how) };
        }
        WM_DESTROY => {
            if let Some(shown) = SHOWN.take() {
                keep_place(window, &shown.dir);
                if let Some(controller) = shown.controller {
                    unsafe { call!(controller.0, 24) };
                }
            }
        }
        _ => return unsafe { DefWindowProcW(window, message, w, l) },
    }
    0
}

fn keep_place(window: HWND, dir: &Path) {
    let mut place = WINDOWPLACEMENT {
        length: size_of::<WINDOWPLACEMENT>() as u32,
        ..Default::default()
    };
    if unsafe { GetWindowPlacement(window, &mut place) } == 0 {
        return;
    }
    let at = place.rcNormalPosition;
    let whole = u8::from(place.showCmd == SW_SHOWMAXIMIZED as u32);
    let line = format!(
        "{},{},{},{},{whole}\n",
        at.left, at.top, at.right, at.bottom
    );
    let _ = std::fs::write(dir.join(PLACE), line); // the next time it opens in the middle
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_place_that_makes_no_sense_is_left_out() {
        let (place, whole) = placed("100,50,1460,950,1\n").unwrap();
        assert_eq!((place.left, place.bottom, whole), (100, 950, true));
        for text in [
            "",
            "1,2,3",
            "0,0,10,10,0",
            "a,b,c,d,e",
            "0,0,2147483647,900,0,1",
        ] {
            assert!(placed(text).is_none(), "{text}");
        }
        assert!(placed("-2147483648,0,2147483647,900,0").is_none());
    }
}
