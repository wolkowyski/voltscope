//! The UPS over USB: finds it, opens it to read only, and takes each answer that it gives. The driver
//! is the one that Windows installs by itself, and no administrator rights are needed. Only while an order
//! that the user gave is on its way there is something open that could write.

use std::io::{Error, Result};
use std::ptr::{null, null_mut};
use std::sync::{Mutex, PoisonError};
use std::time::Duration;

use windows_sys::Win32::Devices::DeviceAndDriverInstallation::{
    DIGCF_DEVICEINTERFACE, DIGCF_PRESENT, HDEVINFO, SP_DEVICE_INTERFACE_DATA,
    SP_DEVICE_INTERFACE_DETAIL_DATA_W, SetupDiDestroyDeviceInfoList, SetupDiEnumDeviceInterfaces,
    SetupDiGetClassDevsW, SetupDiGetDeviceInterfaceDetailW,
};
use windows_sys::Win32::Devices::HumanInterfaceDevice::{
    HidD_GetFeature, HidD_GetHidGuid, HidD_SetFeature,
};
use windows_sys::Win32::Foundation::{
    CloseHandle, GENERIC_READ, GENERIC_WRITE, HANDLE, INVALID_HANDLE_VALUE,
};
use windows_sys::Win32::Storage::FileSystem::{
    CreateFileW, FILE_SHARE_READ, FILE_SHARE_WRITE, OPEN_EXISTING,
};
use windows_sys::core::GUID;

use crate::answer::{self, Answer};
use crate::say;
use crate::win::{from_wide, wide};

/// Powercom, which makes it for TRV, and the unit that is known. Others may speak the same way.
const MAKER: &str = "vid_0d9f&pid_";
const KNOWN: &str = "0004";
/// What is going on, one bit for each thing.
const STATUS: u8 = 0x0A;
/// Where the last answer of the inverter is, seven bytes in each report.
const MAILBOX: std::ops::Range<u8> = 0xA0..0xA7;
const BEEPER: u8 = 0x13;
const ALARM_ON: u8 = 2;
const ALARM_OFF: u8 = 3;
const TEST: u8 = 0x15;
const DATE: u8 = 0x0D;
const RUNTIME: u8 = 0x37;
/// The number of the report and what it brings.
const REPORT: usize = 8;
/// It takes up to two seconds to show that its alarm changed: how often it is looked at, and how many times.
const LOOK: Duration = Duration::from_millis(100);
const LOOKS: usize = 40;

/// What only the USB chip says. Most of it is of no use, and the page tells so.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Extras {
    /// 2 on, 3 silenced.
    pub beeper: u8,
    /// 1 passed, 5 going on.
    pub test: u8,
    /// Charging, discharging, mains, battery there and others, from the first bit on.
    pub status: u16,
    /// Year since 1980, month and day, in the bits of the HID standard.
    pub date: u16,
    /// Seconds.
    pub runtime: u16,
}

impl Extras {
    /// Whether the alarm is on, if what the UPS says of it makes sense.
    pub fn alarm(&self) -> Option<bool> {
        alarm(self.beeper)
    }
}

/// What can be asked of it. Nothing here turns its outlets off on purpose.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Order {
    /// The alarm, on or silenced.
    Alarm(bool),
    /// A few seconds on its battery: with a spent one, the outlets are left without voltage.
    Test,
}

impl Order {
    pub fn parse(text: &str) -> Option<Self> {
        Some(match text {
            "alarm-on" => Self::Alarm(true),
            "alarm-off" => Self::Alarm(false),
            "test" => Self::Test,
            _ => return None,
        })
    }
}

/// While it goes to battery it garbles this too: then nobody knows.
fn alarm(beeper: u8) -> Option<bool> {
    match beeper {
        ALARM_ON => Some(true),
        ALARM_OFF => Some(false),
        _ => None,
    }
}

pub struct Ups {
    /// The number that says which one of the units of its maker it is.
    pub unit: String,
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
        Self::open(GENERIC_READ) // without writing, nothing can turn anything off
    }

    fn open(access: u32) -> Option<Self> {
        let (path, unit) = find()?;
        let path = wide(&path);
        let device = unsafe {
            CreateFileW(
                path.as_ptr(),
                access,
                FILE_SHARE_READ | FILE_SHARE_WRITE,
                null(),
                OPEN_EXISTING,
                0,
                null_mut(),
            )
        };
        let last = Vec::new();
        (device != INVALID_HANDLE_VALUE).then_some(Self { unit, device, last })
    }

    /// Opens it to write only for this. Gives why not, if it could not be done.
    pub fn order(order: Order) -> std::result::Result<(), String> {
        // A program under development never touches the UPS that the PC may be hanging from.
        if cfg!(debug_assertions) {
            return Ok(());
        }
        let ups = Self::open(GENERIC_READ | GENERIC_WRITE).ok_or_else(|| {
            say!(
                "No se encuentra el UPS. Revisa el cable USB.",
                "The UPS cannot be found. Check the USB cable."
            )
        })?;
        // Anything sent to the alarm changes it to the other one: two at once would leave it as it was.
        static ONE_AT_A_TIME: Mutex<()> = Mutex::new(());
        let _turn = ONE_AT_A_TIME.lock().unwrap_or_else(PoisonError::into_inner);
        let refused = |e| {
            say!(
                "El UPS no aceptó la orden: {e}",
                "The UPS did not take it: {e}"
            )
        };
        let (id, value) = match order {
            Order::Alarm(on) => {
                if ups.alarm().map_err(refused)? == on {
                    return Ok(());
                }
                (BEEPER, if on { 1 } else { 2 })
            }
            Order::Test => (TEST, 1),
        };
        let mut data = [0u8; REPORT];
        (data[0], data[1]) = (id, value);
        let sent = unsafe { HidD_SetFeature(ups.device, data.as_ptr().cast(), REPORT as u32) };
        if sent == 0 {
            return Err(refused(Error::last_os_error()));
        }
        let Order::Alarm(on) = order else {
            return Ok(());
        };
        // Until it says so it is not done, and another order would undo it.
        let done = (0..LOOKS).any(|_| {
            std::thread::sleep(LOOK);
            ups.alarm().is_ok_and(|now| now == on)
        });
        done.then_some(()).ok_or_else(|| {
            say!(
                "El UPS no confirmó el cambio de la alarma. Intenta nuevamente.",
                "The UPS did not confirm that its alarm changed. Try again."
            )
        })
    }

    /// Whether its alarm is on. Without knowing it, nothing can be sent.
    fn alarm(&self) -> Result<bool> {
        let garbled = std::io::ErrorKind::InvalidData;
        alarm(self.report(BEEPER)?[0]).ok_or(garbled.into())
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
            status: word(STATUS)?,
            date: word(DATE)?,
            runtime: word(RUNTIME)?,
        })
    }
}

/// Its path among the devices of the class HID, and which unit it is. The known one first, if there are several.
fn find() -> Option<(String, String)> {
    let mut other = None;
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
                return other;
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
            let Some(unit) = unit_of(&path) else { continue };
            if unit == KNOWN {
                return Some((path, unit));
            }
            other.get_or_insert((path, unit));
        }
    }
    other
}

/// The four letters after the maker, if it is one of its units.
fn unit_of(path: &str) -> Option<String> {
    let path = path.to_lowercase();
    let (_, rest) = path.split_once(MAKER)?;
    rest.get(..4).map(String::from)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_which_unit_of_the_maker_it_is() {
        let path = r"\\?\HID#VID_0D9F&PID_00A5&MI_00#7&1a2b&0&0000#{4d1e55b2}";
        assert_eq!(unit_of(path).as_deref(), Some("00a5"));
        assert_eq!(unit_of(r"\\?\hid#vid_046d&pid_c52b#8"), None);
        assert_eq!(unit_of("vid_0d9f&pid_0"), None);
    }

    #[test]
    fn only_takes_the_orders_that_it_knows() {
        assert_eq!(Order::parse("alarm-off"), Some(Order::Alarm(false)));
        assert_eq!(Order::parse("test"), Some(Order::Test));
        assert_eq!(Order::parse("off"), None);
    }
}
