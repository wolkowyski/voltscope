//! Small helpers shared by the modules that talk to Windows.

use std::fs::{File, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};

use windows_sys::Win32::Security::Cryptography::{
    BCRYPT_USE_SYSTEM_PREFERRED_RNG, BCryptGenRandom,
};
use windows_sys::Win32::System::Registry::{
    HKEY, HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, KEY_READ, REG_SZ, RRF_RT_REG_BINARY,
    RRF_RT_REG_DWORD, RRF_RT_REG_SZ, RegCloseKey, RegEnumValueW, RegGetValueW, RegOpenKeyExW,
};
use windows_sys::Win32::System::SystemInformation::{GetSystemDirectoryW, GetTickCount64};
use windows_sys::Win32::System::WindowsProgramming::QueryUnbiasedInterruptTime;
use windows_sys::Win32::UI::Shell::ShellExecuteW;
use windows_sys::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

pub fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

/// Decodes a NUL-terminated (or full) UTF-16 buffer.
pub fn from_wide(buf: &[u16]) -> String {
    let len = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
    String::from_utf16_lossy(&buf[..len]).trim().to_owned()
}

/// Reads a number from the registry of the user.
pub fn registry_number(key: &str, value: &str) -> Option<u32> {
    let (key, value) = (wide(key), wide(value));
    let (mut number, mut size) = (0u32, size_of::<u32>() as u32);
    let rc = unsafe {
        RegGetValueW(
            HKEY_CURRENT_USER,
            key.as_ptr(),
            value.as_ptr(),
            RRF_RT_REG_DWORD,
            std::ptr::null_mut(),
            (&raw mut number).cast(),
            &mut size,
        )
    };
    (rc == 0).then_some(number)
}

/// Reads a string value from the registry.
pub fn registry_string(root: HKEY, key: &str, value: &str) -> Option<String> {
    let (key, value) = (wide(key), wide(value));
    let mut buf = [0u16; 1024];
    let mut size = std::mem::size_of_val(&buf) as u32;
    let rc = unsafe {
        RegGetValueW(
            root,
            key.as_ptr(),
            value.as_ptr(),
            RRF_RT_REG_SZ,
            std::ptr::null_mut(),
            buf.as_mut_ptr().cast(),
            &mut size,
        )
    };
    (rc == 0).then(|| from_wide(&buf))
}

/// Every string value under a key of the registry.
pub fn registry_strings(root: HKEY, key: &str) -> Vec<String> {
    const NO_MORE_ITEMS: u32 = 259;
    let mut handle = std::ptr::null_mut();
    if unsafe { RegOpenKeyExW(root, wide(key).as_ptr(), 0, KEY_READ, &mut handle) } != 0 {
        return Vec::new();
    }
    let (mut name, mut data) = ([0u16; 1024], vec![0u16; 16 * 1024]);
    let mut found = Vec::new();
    for index in 0.. {
        let (mut name_length, mut size) = (name.len() as u32, size_of_val(&data[..]) as u32);
        let mut kind = 0;
        let rc = unsafe {
            RegEnumValueW(
                handle,
                index,
                name.as_mut_ptr(),
                &mut name_length,
                std::ptr::null(),
                &mut kind,
                data.as_mut_ptr().cast(),
                &mut size,
            )
        };
        if rc == NO_MORE_ITEMS {
            break;
        }
        // One that does not fit is skipped: it is not one of the short ones that are read here.
        if rc == 0 && kind == REG_SZ {
            found.push(from_wide(&data[..size as usize / 2]));
        }
    }
    unsafe { RegCloseKey(handle) };
    found
}

/// Milliseconds that the PC has been awake since it started. It does not count the time asleep, and
/// setting the clock does not change it.
pub fn awake() -> u64 {
    let mut tenths = 0; // of a microsecond
    unsafe { QueryUnbiasedInterruptTime(&mut tenths) };
    tenths / 10_000
}

/// Milliseconds since the PC started, asleep or not.
pub fn uptime() -> u64 {
    unsafe { GetTickCount64() }
}

/// When Windows was shut down as it should for the last time, in milliseconds since 1970. If the power goes, it does not
/// change.
pub fn shut_down() -> Option<u64> {
    const TO_1970: u64 = 11_644_473_600_000; // from 1601, where Windows counts from
    let (key, value) = (
        wide(r"SYSTEM\CurrentControlSet\Control\Windows"),
        wide("ShutdownTime"),
    );
    let mut tenths = [0u8; 8]; // of a microsecond
    let mut size = tenths.len() as u32;
    let rc = unsafe {
        RegGetValueW(
            HKEY_LOCAL_MACHINE,
            key.as_ptr(),
            value.as_ptr(),
            RRF_RT_REG_BINARY,
            std::ptr::null_mut(),
            tenths.as_mut_ptr().cast(),
            &mut size,
        )
    };
    let since_1601 = u64::from_le_bytes(tenths) / 10_000;
    since_1601.checked_sub(TO_1970).filter(|_| rc == 0)
}

/// Opens an address or a folder with what Windows uses for it.
pub fn show(what: &str) {
    let (verb, what) = (wide("open"), wide(what));
    unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            verb.as_ptr(),
            what.as_ptr(),
            std::ptr::null(),
            std::ptr::null(),
            SW_SHOWNORMAL,
        )
    };
}

/// A program of Windows by its whole path: by its name alone, one beside this .exe would be the one that starts.
pub fn system_program(name: &str) -> PathBuf {
    let mut folder = [0u16; 260];
    unsafe { GetSystemDirectoryW(folder.as_mut_ptr(), folder.len() as u32) };
    Path::new(&from_wide(&folder)).join(name)
}

/// Bytes that nobody can guess.
pub fn random<const N: usize>() -> [u8; N] {
    let mut bytes = [0; N];
    let status = unsafe {
        BCryptGenRandom(
            std::ptr::null_mut(),
            bytes.as_mut_ptr(),
            N as u32,
            BCRYPT_USE_SYSTEM_PREFERRED_RNG,
        )
    };
    assert_eq!(status, 0, "Windows gave no random bytes");
    bytes
}

/// Adds some lines and waits until they are on the disk: the power may go at any moment.
pub fn add(path: &Path, lines: &str) -> std::io::Result<()> {
    let mut file: File = OpenOptions::new().create(true).append(true).open(path)?;
    file.write_all(format!("{lines}\n").as_bytes())?;
    file.sync_data()
}

/// The same with what is measured: a full disk must not stop it.
pub fn append(path: &Path, lines: &str) {
    let _ = add(path, lines);
}

/// What was being written when the power went can be anything, and may have no end. The next line must
/// not become part of it.
pub fn read(path: &Path) -> String {
    let bytes = std::fs::read(path).unwrap_or_default();
    if bytes.last().is_some_and(|last| *last != b'\n') {
        append(path, "");
    }
    String::from_utf8_lossy(&bytes).into_owned()
}

/// Writes another file that then takes the place of that one: if the power goes halfway, the old one is
/// whole.
pub fn replace(path: &Path, text: &str) -> std::io::Result<()> {
    let new = path.with_extension("new");
    let mut file = File::create(&new)?;
    file.write_all(text.as_bytes())?;
    file.sync_all()?;
    std::fs::rename(new, path)
}
