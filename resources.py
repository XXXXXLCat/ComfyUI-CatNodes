# -*- coding: utf-8 -*-
"""Physical-RAM reclamation used by 🐈‍⬛CatRAMReclaim.

The node exposes one switch. When it is on, this module performs the whole
pass: reset the system file cache, trim accessible process working sets,
shrink ComfyUI's own working set, then repeat. Windows bindings are installed
only on Windows; on Linux only the libc heap trim applies.
"""

import ctypes
import platform
import time

from .sensors import read_physical_memory

_SYSTEM = platform.system()
_IS_WINDOWS = _SYSTEM == "Windows"
_IS_LINUX = _SYSTEM == "Linux"

PASSES = 3
PASS_DELAY_SECONDS = 1

_TH32CS_SNAPPROCESS = 0x00000002
_PROCESS_SET_QUOTA = 0x0100
_PROCESS_QUERY_INFORMATION = 0x0400
_PROCESS_ALL_ACCESS = 0x001F0FFF

_KERNEL32 = None
_PSAPI = None
_ENTRY = None

if _IS_WINDOWS:
    from ctypes import wintypes

    class _ENTRY(ctypes.Structure):
        _fields_ = [
            ("dwSize", wintypes.DWORD),
            ("cntUsage", wintypes.DWORD),
            ("th32ProcessID", wintypes.DWORD),
            ("th32DefaultHeapID", ctypes.c_size_t),
            ("th32ModuleID", wintypes.DWORD),
            ("cntThreads", wintypes.DWORD),
            ("th32ParentProcessID", wintypes.DWORD),
            ("pcPriClassBase", wintypes.LONG),
            ("dwFlags", wintypes.DWORD),
            ("szExeFile", wintypes.WCHAR * 260),
        ]

    _KERNEL32 = ctypes.windll.kernel32
    _PSAPI = ctypes.windll.psapi
    _KERNEL32.CreateToolhelp32Snapshot.argtypes = [wintypes.DWORD, wintypes.DWORD]
    _KERNEL32.CreateToolhelp32Snapshot.restype = wintypes.HANDLE
    _KERNEL32.Process32FirstW.argtypes = [wintypes.HANDLE, ctypes.POINTER(_ENTRY)]
    _KERNEL32.Process32FirstW.restype = wintypes.BOOL
    _KERNEL32.Process32NextW.argtypes = [wintypes.HANDLE, ctypes.POINTER(_ENTRY)]
    _KERNEL32.Process32NextW.restype = wintypes.BOOL
    _KERNEL32.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
    _KERNEL32.OpenProcess.restype = wintypes.HANDLE
    _KERNEL32.CloseHandle.argtypes = [wintypes.HANDLE]
    _KERNEL32.CloseHandle.restype = wintypes.BOOL
    _KERNEL32.SetSystemFileCacheSize.argtypes = [
        ctypes.c_size_t, ctypes.c_size_t, wintypes.DWORD,
    ]
    _KERNEL32.SetSystemFileCacheSize.restype = wintypes.BOOL
    _KERNEL32.SetProcessWorkingSetSize.argtypes = [
        wintypes.HANDLE, ctypes.c_size_t, ctypes.c_size_t,
    ]
    _KERNEL32.SetProcessWorkingSetSize.restype = wintypes.BOOL
    _PSAPI.EmptyWorkingSet.argtypes = [wintypes.HANDLE]
    _PSAPI.EmptyWorkingSet.restype = wintypes.BOOL


def _reset_file_cache():
    """Drop the system file-cache working set (Windows) or trim the heap (Linux)."""
    if _IS_WINDOWS:
        try:
            _KERNEL32.SetSystemFileCacheSize(-1, -1, 0)
        except Exception:
            pass
    elif _IS_LINUX:
        try:
            libc = ctypes.CDLL("libc.so.6")
            libc.malloc_trim.argtypes = [ctypes.c_size_t]
            libc.malloc_trim.restype = ctypes.c_int
            libc.malloc_trim(0)
        except Exception:
            pass


def _process_ids():
    """Yield process IDs above the reserved system range via Toolhelp32."""
    if not _IS_WINDOWS:
        return
    snapshot = _KERNEL32.CreateToolhelp32Snapshot(_TH32CS_SNAPPROCESS, 0)
    if not snapshot or snapshot == -1:
        return
    entry = _ENTRY()
    entry.dwSize = ctypes.sizeof(_ENTRY)
    try:
        if not _KERNEL32.Process32FirstW(snapshot, ctypes.byref(entry)):
            return
        while True:
            if entry.th32ProcessID > 4:
                yield entry.th32ProcessID
            if not _KERNEL32.Process32NextW(snapshot, ctypes.byref(entry)):
                return
    finally:
        _KERNEL32.CloseHandle(snapshot)


def _trim_process_working_sets():
    """Empty each accessible process working set; report how many were skipped."""
    if not _IS_WINDOWS:
        return 0
    skipped = 0
    for pid in _process_ids():
        handle = _KERNEL32.OpenProcess(
            _PROCESS_QUERY_INFORMATION | _PROCESS_SET_QUOTA, False, pid
        )
        if not handle:
            handle = _KERNEL32.OpenProcess(_PROCESS_ALL_ACCESS, False, pid)
        if not handle:
            skipped += 1
            continue
        try:
            if not _PSAPI.EmptyWorkingSet(handle):
                skipped += 1
        except Exception:
            skipped += 1
        finally:
            _KERNEL32.CloseHandle(handle)
    return skipped


def _trim_own_working_set():
    """Shrink ComfyUI's own working set, including mapped DLL pages."""
    if not _IS_WINDOWS:
        return
    try:
        _KERNEL32.SetProcessWorkingSetSize(-1, -1, -1)
    except Exception:
        pass


def reclaim_ram(*, passes=PASSES, delay=PASS_DELAY_SECONDS):
    """Run the full reclamation sequence; return (before, after, skipped)."""
    before = read_physical_memory()
    skipped = 0
    for _ in range(max(1, int(passes))):
        _reset_file_cache()
        skipped = max(skipped, _trim_process_working_sets())
        _trim_own_working_set()
        time.sleep(delay)
    return before, read_physical_memory(), skipped
