//! The UPS over USB: finds it, opens it to read only, and takes each answer that it gives. The driver
//! is the one that Windows installs by itself, and no administrator rights are needed.

use std::io::{Error, Result};
use std::ptr::{null, null_mut};

use windows_sys::Win32::Devices::DeviceAndDriverInstallation::{
    DIGCF_DEVICEINTERFACE, DIGCF_PRESENT, HDEVINFO, SP_DEVICE_INTERFACE_DATA,
    SP_DEVICE_INTERFACE_DETAIL_DATA_W, SetupDiDestroyDeviceInfoList, SetupDiEnumDeviceInterfaces,
    SetupDiGetClassDevsW, SetupDiGetDeviceInterfaceDetailW,
};
use windows_sys::Win32::Devices::HumanInterfaceDevice::{HidD_GetFeature, HidD_GetHidGuid};
use windows_sys::Win32::Foundation::{CloseHandle, GENERIC_READ, HANDLE, INVALID_HANDLE_VALUE};
use windows_sys::Win32::Storage::FileSystem::{
    CreateFileW, FILE_SHARE_READ, FILE_SHARE_WRITE, OPEN_EXISTING,
};
use windows_sys::core::GUID;

use crate::answer::{self, Answer};
use crate::win::{from_wide, wide};

/// Powercom, which makes it for TRV.
const DEVICE: &str = "vid_0d9f&pid_0004";
/// Where the last answer of the inverter is, seven bytes in each report.
const MAILBOX: std::ops::Range<u8> = 0xA0..0xA7;
const BEEPER: u8 = 0x13;
const TEST: u8 = 0x15;
const DATE: u8 = 0x0D;
const RUNTIME: u8 = 0x37;
/// The number of the report and what it brings.
const REPORT: usize = 8;

/// What only the USB chip says. Most of it is of no use, and the page tells so.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Extras {
    /// 2 on, 3 silenced.
    pub beeper: u8,
    /// 1 passed, 5 going on.
    pub test: u8,
    /// Year since 1980, month and day, in the bits of the HID standard.
    pub date: u16,
    /// Seconds.
    pub runtime: u16,
}

pub struct Ups {
    device: HANDLE,
    /// The last whole answer: it stays there for a while, and it is read several times.
    last: Vec<u8>,
}

// The handle can be used from any thread, and only one has it at a time.
unsafe impl Send for Ups {}

impl Drop for Ups {
    fn drop(&mut self) {
        unsafe { CloseHandle(self.device) };
    }
}

impl Ups {
    /// None while it is not plugged in.
    pub fn connect() -> Option<Self> {
        let path = wide(&find()?);
        let device = unsafe {
            CreateFileW(
                path.as_ptr(),
                GENERIC_READ, // without writing, nothing here can turn anything off
                FILE_SHARE_READ | FILE_SHARE_WRITE,
                null(),
                OPEN_EXISTING,
                0,
                null_mut(),
            )
        };
        let last = Vec::new();
        (device != INVALID_HANDLE_VALUE).then_some(Self { device, last })
    }

    fn report(&self, id: u8) -> Result<[u8; REPORT - 1]> {
        let mut data = [0u8; REPORT];
        data[0] = id;
        let read = unsafe { HidD_GetFeature(self.device, data.as_mut_ptr().cast(), REPORT as u32) };
        if read == 0 {
            return Err(Error::last_os_error());
        }
        Ok(data[1..].try_into().unwrap())
    }

    /// The next answer, if there is a new one. An answer can be read for about 0.4 s, so it has to be
    /// asked several times per second; most of the times one report is enough to know.
    pub fn next(&mut self) -> Result<Option<Answer>> {
        let first = self.report(MAILBOX.start)?;
        let seen = self.last.starts_with(&first);
        // The ratings never change, and they stay there for longer than anything else.
        if !answer::is_whole(first[0])
            || seen && matches!(answer::parse(&self.last), Some(Answer::Rating(_)))
        {
            return Ok(None);
        }
        let mut mailbox = first.to_vec();
        for id in MAILBOX.skip(1) {
            mailbox.extend(self.report(id)?);
        }
        // Another answer may have begun to arrive meanwhile.
        if mailbox == self.last || self.report(MAILBOX.start)? != first {
            return Ok(None);
        }
        let answer = answer::parse(&mailbox);
        self.last = mailbox;
        Ok(answer)
    }

    pub fn extras(&self) -> Result<Extras> {
        let word = |id| {
            self.report(id)
                .map(|data| u16::from_le_bytes([data[0], data[1]]))
        };
        Ok(Extras {
            beeper: self.report(BEEPER)?[0],
            test: self.report(TEST)?[0],
            date: word(DATE)?,
            runtime: word(RUNTIME)?,
        })
    }
}

/// Its path among the devices of the class HID.
fn find() -> Option<String> {
    struct List(HDEVINFO);
    impl Drop for List {
        fn drop(&mut self) {
            unsafe { SetupDiDestroyDeviceInfoList(self.0) };
        }
    }
    unsafe {
        let mut class: GUID = std::mem::zeroed();
        HidD_GetHidGuid(&mut class);
        let what = DIGCF_PRESENT | DIGCF_DEVICEINTERFACE;
        let list = List(SetupDiGetClassDevsW(&class, null(), null_mut(), what));
        for index in 0.. {
            let mut item = SP_DEVICE_INTERFACE_DATA {
                cbSize: size_of::<SP_DEVICE_INTERFACE_DATA>() as u32,
                ..std::mem::zeroed()
            };
            if SetupDiEnumDeviceInterfaces(list.0, null(), &class, index, &mut item) == 0 {
                return None;
            }
            // The size first, then the path: a u32 with a size, and the text after it.
            let mut size = 0;
            SetupDiGetDeviceInterfaceDetailW(list.0, &item, null_mut(), 0, &mut size, null_mut());
            let mut detail = vec![0u32; size.div_ceil(4) as usize];
            let Some(first) = detail.first_mut() else {
                continue;
            };
            *first = size_of::<SP_DEVICE_INTERFACE_DETAIL_DATA_W>() as u32;
            let into = detail.as_mut_ptr().cast();
            if SetupDiGetDeviceInterfaceDetailW(list.0, &item, into, size, null_mut(), null_mut())
                == 0
            {
                continue;
            }
            let text = detail.as_ptr().cast::<u16>().add(2);
            let path = from_wide(std::slice::from_raw_parts(text, size as usize / 2 - 2));
            if path.to_lowercase().contains(DEVICE) {
                return Some(path);
            }
        }
    }
    None
}
