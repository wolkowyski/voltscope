"""Read-only recorder for the TRV NEO 850 (Powercom HID, VID 0D9F / PID 0004).

It only asks the UPS for data (HidD_GetFeature). It never sends commands, needs no
administrator rights and works with the driver that Windows installs by itself.

    py tools/ups_probe.py                    one reading
    py tools/ups_probe.py 300 outage.csv     record 300 s to a CSV, flushed on every row
"""
import csv
import ctypes as C
import re
import sys
import time
from ctypes import wintypes as W

DEVICE = "vid_0d9f&pid_0004"
STATUS = 0x0A
LOAD, CHARGE, RUNTIME, BEEPER = 0x1F, 0x0E, 0x37, 0x13
MAILBOX = range(0xA0, 0xA8)  # last answer of the inverter, 7 bytes per report
FLAGS = ("charging", "discharging", "ac", "battery", "low", "time_expired", "replace",
         "unregulated", "shutdown_requested", "shutdown_imminent", "comm_lost", "overload")

# (input fault output load% hertz battery-or-charge temperature flags
FRAME = re.compile(rb"\((\d{3}\.\d) (\d{3}\.\d) (\d{3}\.\d) (\d{3}) (\d\d\.\d) (\d\d\.\d|\d{4}) (\d\d\.\d) ([01]{8})\r")
FRAME_LEN = 47

hid = C.WinDLL("hid")
setup = C.WinDLL("setupapi", use_last_error=True)
kernel = C.WinDLL("kernel32", use_last_error=True)
INVALID = W.HANDLE(-1).value


class Guid(C.Structure):
    _fields_ = [("bytes", C.c_ubyte * 16)]


class Interface(C.Structure):
    _fields_ = [("size", W.DWORD), ("guid", Guid), ("flags", W.DWORD), ("reserved", C.c_void_p)]


setup.SetupDiGetClassDevsW.restype = W.HANDLE
setup.SetupDiGetClassDevsW.argtypes = [C.POINTER(Guid), W.LPCWSTR, W.HWND, W.DWORD]
setup.SetupDiEnumDeviceInterfaces.argtypes = [W.HANDLE, C.c_void_p, C.POINTER(Guid), W.DWORD, C.POINTER(Interface)]
setup.SetupDiGetDeviceInterfaceDetailW.argtypes = [
    W.HANDLE, C.POINTER(Interface), C.c_void_p, W.DWORD, C.POINTER(W.DWORD), C.c_void_p]
setup.SetupDiDestroyDeviceInfoList.argtypes = [W.HANDLE]
kernel.CreateFileW.restype = W.HANDLE
kernel.CreateFileW.argtypes = [W.LPCWSTR, W.DWORD, W.DWORD, C.c_void_p, W.DWORD, W.DWORD, W.HANDLE]
kernel.CloseHandle.argtypes = [W.HANDLE]
hid.HidD_GetFeature.restype = C.c_ubyte
hid.HidD_GetFeature.argtypes = [W.HANDLE, C.c_void_p, W.ULONG]


def find():
    """Path of the UPS, or None while it is unplugged."""
    guid = Guid()
    hid.HidD_GetHidGuid(C.byref(guid))
    devices = setup.SetupDiGetClassDevsW(C.byref(guid), None, None, 0x12)  # present | interface
    try:
        index = 0
        while True:
            item = Interface(size=C.sizeof(Interface))
            if not setup.SetupDiEnumDeviceInterfaces(devices, None, C.byref(guid), index, C.byref(item)):
                return None
            index += 1
            size = W.DWORD()
            setup.SetupDiGetDeviceInterfaceDetailW(devices, C.byref(item), None, 0, C.byref(size), None)
            detail = C.create_string_buffer(size.value)
            C.cast(detail, C.POINTER(W.DWORD))[0] = 8  # cbSize of the 64-bit structure
            if setup.SetupDiGetDeviceInterfaceDetailW(devices, C.byref(item), detail, size, None, None):
                path = C.wstring_at(C.addressof(detail) + 4)
                if DEVICE in path.lower():
                    return path
    finally:
        setup.SetupDiDestroyDeviceInfoList(devices)


def connect():
    path = find()
    if not path:
        return None
    handle = kernel.CreateFileW(path, 0x80000000, 3, None, 3, 0, None)  # read, shared
    return None if handle in (None, INVALID) else handle


def feature(handle, report):
    data = (C.c_ubyte * 8)(report)
    if not hid.HidD_GetFeature(handle, data, 8):
        raise OSError(f"report {report:#04x}: error {kernel.GetLastError()}")
    return bytes(data)[1:]


def frame(handle, data):
    """The inverter's status answer in the mailbox, or None if it is another one or still arriving."""
    # The first byte counts what has arrived. It is asked again in case a new answer started meanwhile.
    if data[0] != FRAME_LEN or feature(handle, MAILBOX[0]) != data[:7]:
        return None
    match = FRAME.match(data[1:])
    return match and [g.decode() for g in match.groups()]


def read(handle):
    word = lambda r: int.from_bytes(feature(handle, r)[:2], "little")
    status = word(STATUS)
    row = {
        "flags": "+".join(name for bit, name in enumerate(FLAGS) if status >> bit & 1),
        "status": f"{status:04x}",
        "hid_load": feature(handle, LOAD)[0],
        "hid_charge": feature(handle, CHARGE)[0],
        "hid_runtime": word(RUNTIME),
        "beeper": feature(handle, BEEPER)[0],
    }
    mailbox = b"".join(feature(handle, r) for r in MAILBOX)
    row["raw"] = mailbox.hex()  # kept whole: on battery the answers may look different
    if values := frame(handle, mailbox):
        row |= dict(zip(("vin", "vfault", "vout", "load", "hz"), values))
        # Two answers take turns: one brings the battery's volts and the other its charge.
        row["charge" if len(values[5]) == 4 and "." not in values[5] else "vbat"] = values[5]
        row["bits"] = values[7]
    return row


FIELDS = ["time", "seconds", "flags", "status", "vin", "vfault", "vout", "load", "hz", "vbat", "charge", "bits",
          "hid_load", "hid_charge", "hid_runtime", "beeper", "raw", "error"]


def main():
    seconds = float(sys.argv[1]) if len(sys.argv) > 1 else 0
    path = sys.argv[2] if len(sys.argv) > 2 else None
    file = open(path, "w", newline="", encoding="utf-8") if path else None
    writer = file and csv.DictWriter(file, FIELDS)
    if writer:
        writer.writeheader()
    handle, start = None, time.time()
    while True:
        row = {"time": time.strftime("%H:%M:%S"), "seconds": f"{time.time() - start:.1f}"}
        try:
            handle = handle or connect()
            if not handle:
                raise OSError("UPS not found")
            row |= read(handle)
        except OSError as error:  # unplugged or reset: try again on the next turn
            row["error"] = str(error)
            if handle:
                kernel.CloseHandle(handle)
                handle = None
        print("  ".join(f"{k}={v}" for k, v in row.items() if k not in ("seconds", "raw")), flush=True)
        if writer:
            writer.writerow(row)
            file.flush()
        if time.time() - start >= seconds:
            break
        time.sleep(0.5)


if __name__ == "__main__":
    main()
