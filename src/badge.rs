//! Draws a few digits as an icon, so that the volts can be read next to the clock without opening
//! anything. The small window is drawn on the same paper.

use std::ptr::{null, null_mut};

use windows_sys::Win32::Foundation::{RECT, SIZE};
use windows_sys::Win32::Graphics::Gdi::{
    ANTIALIASED_QUALITY, BITMAPINFO, BITMAPINFOHEADER, CreateBitmap, CreateCompatibleDC,
    CreateDIBSection, CreateFontW, DIB_RGB_COLORS, DT_CENTER, DT_NOCLIP, DT_SINGLELINE, DT_VCENTER,
    DeleteDC, DeleteObject, DrawTextW, FW_SEMIBOLD, GdiFlush, GetTextExtentPoint32W, HBITMAP, HDC,
    HGDIOBJ, SelectObject, SetBkMode, SetTextColor, TRANSPARENT,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{CreateIconIndirect, HICON, ICONINFO};

use crate::win::wide;

/// Comes with Windows, and is as narrow as it gets.
const FONT: &str = "Bahnschrift SemiBold Condensed";
const BLACK_TEXT: u32 = 0x001B_1F22;
const WHITE_TEXT: u32 = 0x00FF_FFFF;

/// A picture in memory where Windows writes, and whose pixels can then be changed one by one.
pub struct Paper {
    dc: HDC,
    bitmap: HBITMAP,
    before: HGDIOBJ,
    pixels: *mut u32,
    size: (i32, i32),
}

impl Paper {
    /// All black. In pixels.
    pub fn new(width: i32, height: i32) -> Option<Self> {
        unsafe {
            let dc = CreateCompatibleDC(null_mut());
            let about = BITMAPINFO {
                bmiHeader: BITMAPINFOHEADER {
                    biSize: size_of::<BITMAPINFOHEADER>() as u32,
                    biWidth: width,
                    biHeight: -height, // from the top down
                    biPlanes: 1,
                    biBitCount: 32,
                    ..std::mem::zeroed()
                },
                ..std::mem::zeroed()
            };
            let mut bits = null_mut();
            let bitmap = CreateDIBSection(dc, &about, DIB_RGB_COLORS, &mut bits, null_mut(), 0);
            if bits.is_null() {
                DeleteDC(dc);
                return None;
            }
            SetBkMode(dc, TRANSPARENT as i32);
            Some(Self {
                dc,
                bitmap,
                before: SelectObject(dc, bitmap),
                pixels: bits.cast(),
                size: (width, height),
            })
        }
    }

    pub fn dc(&self) -> HDC {
        self.dc
    }

    /// Does something with the letters at that height.
    fn with_font<T>(&self, height: i32, run: impl FnOnce() -> T) -> T {
        unsafe {
            let font = CreateFontW(
                -height,
                0,
                0,
                0,
                FW_SEMIBOLD as i32,
                0,
                0,
                0,
                0,
                0,
                0,
                ANTIALIASED_QUALITY as u32,
                0,
                wide(FONT).as_ptr(),
            );
            let before = SelectObject(self.dc, font);
            let done = run();
            SelectObject(self.dc, before);
            DeleteObject(font);
            done
        }
    }

    /// `how`: the `DT_` of Windows.
    pub fn write(&mut self, text: &str, height: i32, colour: u32, mut room: RECT, how: u32) {
        let text = wide(text);
        self.with_font(height, || unsafe {
            SetTextColor(self.dc, colour);
            DrawTextW(self.dc, text.as_ptr(), -1, &mut room, how);
        });
    }

    /// Row by row.
    pub fn pixels(&mut self) -> &mut [u32] {
        unsafe {
            GdiFlush();
            std::slice::from_raw_parts_mut(self.pixels, (self.size.0 * self.size.1) as usize)
        }
    }
}

impl Drop for Paper {
    fn drop(&mut self) {
        unsafe {
            SelectObject(self.dc, self.before);
            DeleteObject(self.bitmap);
            DeleteDC(self.dc);
        }
    }
}

/// `size` in pixels. `on_light`: the taskbar is light. The caller has to destroy it.
pub fn icon(text: &str, size: i32, on_light: bool) -> Option<HICON> {
    let mut paper = Paper::new(size, size)?;
    let room = RECT {
        left: 0,
        top: 0,
        right: size,
        bottom: size,
    };
    let how = DT_CENTER | DT_VCENTER | DT_SINGLELINE | DT_NOCLIP;
    paper.write(text, biggest(&paper, text, size), WHITE_TEXT, room, how);
    // White over black: what each pixel has of white is what the text covers of it.
    let ink = if on_light { BLACK_TEXT } else { WHITE_TEXT };
    for pixel in paper.pixels() {
        *pixel = ink | (*pixel & 0xFF) << 24;
    }
    unsafe {
        SelectObject(paper.dc, paper.before); // the icon copies it, and it cannot be in use meanwhile
        let mask = CreateBitmap(size, size, 1, 1, null());
        let icon = CreateIconIndirect(&ICONINFO {
            fIcon: 1,
            hbmMask: mask,
            hbmColor: paper.bitmap,
            ..std::mem::zeroed()
        });
        DeleteObject(mask);
        (!icon.is_null()).then_some(icon)
    }
}

/// As big as any figure with as many digits fits, so that it does not change size all the time.
fn biggest(paper: &Paper, text: &str, size: i32) -> i32 {
    let widest = vec![u16::from(b'8'); text.encode_utf16().count()];
    let fits = |height: &i32| {
        let mut extent = SIZE::default();
        paper.with_font(*height, || unsafe {
            GetTextExtentPoint32W(paper.dc, widest.as_ptr(), widest.len() as i32, &mut extent)
        });
        extent.cx <= size
    };
    let mut heights = (size / 2..=size * 5 / 4).rev();
    heights.find(fits).unwrap_or(size / 2)
}

#[cfg(test)]
mod tests {
    use super::*;
    use windows_sys::Win32::UI::WindowsAndMessaging::DestroyIcon;

    #[test]
    fn any_figure_becomes_an_icon() {
        for (text, size) in [("7", 16), ("215", 16), ("1024", 20), ("", 32)] {
            let icon = icon(text, size, false).unwrap();
            unsafe { DestroyIcon(icon) };
        }
    }
}
