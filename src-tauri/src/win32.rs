#[derive(Debug, Clone, Copy)]
pub struct WindowContext {
    pub hwnd: isize,
    pub cursor_x: i32,
    pub cursor_y: i32,
}

#[cfg(target_os = "windows")]
mod imp {
    use super::WindowContext;
    use std::mem::size_of;
    use std::thread;
    use std::time::{Duration, Instant};
    use windows::Win32::Foundation::{HWND, POINT};
    use windows::Win32::Graphics::Gdi::{
        GetMonitorInfoW, MonitorFromPoint, MONITORINFO, MONITOR_DEFAULTTONEAREST,
    };
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        GetAsyncKeyState, SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYBD_EVENT_FLAGS,
        KEYEVENTF_KEYUP, VIRTUAL_KEY, VK_C, VK_CONTROL, VK_E, VK_MENU, VK_SHIFT, VK_V,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        GetCursorPos, GetForegroundWindow, SetForegroundWindow,
    };

    fn is_key_down(vk: VIRTUAL_KEY) -> bool {
        // High bit indicates the key is currently physically pressed.
        unsafe { (GetAsyncKeyState(vk.0 as i32) as u16 & 0x8000) != 0 }
    }

    fn key_input(vk: VIRTUAL_KEY, flags: KEYBD_EVENT_FLAGS) -> INPUT {
        INPUT {
            r#type: INPUT_KEYBOARD,
            Anonymous: INPUT_0 {
                ki: KEYBDINPUT {
                    wVk: vk,
                    wScan: 0,
                    dwFlags: flags,
                    time: 0,
                    dwExtraInfo: 0,
                },
            },
        }
    }

    /// Captures the currently focused window handle and pointer coordinates before our popup shows.
    pub fn capture_foreground_and_cursor() -> WindowContext {
        unsafe {
            let hwnd = GetForegroundWindow();
            let mut point = POINT { x: 0, y: 0 };
            let _ = GetCursorPos(&mut point);
            WindowContext {
                hwnd: hwnd.0 as isize,
                cursor_x: point.x,
                cursor_y: point.y,
            }
        }
    }

    /// Clamps the floating popup near the cursor within the active monitor's work area.
    pub fn clamp_to_monitor(cursor_x: i32, cursor_y: i32, width: i32, height: i32) -> (i32, i32) {
        let mut x = cursor_x + 14;
        let mut y = cursor_y + 14;

        unsafe {
            let pt = POINT {
                x: cursor_x,
                y: cursor_y,
            };
            let monitor = MonitorFromPoint(pt, MONITOR_DEFAULTTONEAREST);
            let mut info = MONITORINFO {
                cbSize: size_of::<MONITORINFO>() as u32,
                ..Default::default()
            };
            if GetMonitorInfoW(monitor, &mut info).as_bool() {
                let work = info.rcWork;
                let max_x = (work.right - width - 8).max(work.left + 8);
                let max_y = (work.bottom - height - 8).max(work.top + 8);
                x = x.clamp(work.left + 8, max_x);
                y = y.clamp(work.top + 8, max_y);
            }
        }

        (x, y)
    }

    /// Waits briefly for Ctrl+Shift+E physical modifiers to release so Ctrl+C isn't misread as Ctrl+Shift+C.
    pub fn wait_for_shortcut_release() {
        let start = Instant::now();
        let timeout = Duration::from_millis(240);
        while start.elapsed() < timeout {
            if !is_key_down(VK_SHIFT) && !is_key_down(VK_E) && !is_key_down(VK_MENU) {
                break;
            }
            thread::sleep(Duration::from_millis(12));
        }

        // Send explicit key-up for Shift/E/Ctrl if any remained held.
        let mut releases: Vec<INPUT> = Vec::new();
        for vk in [VK_SHIFT, VK_E, VK_CONTROL] {
            if is_key_down(vk) {
                releases.push(key_input(vk, KEYEVENTF_KEYUP));
            }
        }
        if !releases.is_empty() {
            unsafe {
                SendInput(&releases, size_of::<INPUT>() as i32);
            }
            thread::sleep(Duration::from_millis(15));
        }
    }

    fn send_ctrl_combo(key: VIRTUAL_KEY) {
        let inputs = [
            key_input(VK_CONTROL, KEYBD_EVENT_FLAGS(0)),
            key_input(key, KEYBD_EVENT_FLAGS(0)),
            key_input(key, KEYEVENTF_KEYUP),
            key_input(VK_CONTROL, KEYEVENTF_KEYUP),
        ];
        unsafe {
            SendInput(&inputs, size_of::<INPUT>() as i32);
        }
    }

    pub fn send_ctrl_c() {
        wait_for_shortcut_release();
        send_ctrl_combo(VK_C);
    }

    pub fn send_ctrl_v() {
        send_ctrl_combo(VK_V);
    }

    pub fn restore_foreground_window(hwnd: isize) -> bool {
        if hwnd == 0 {
            return false;
        }
        unsafe { SetForegroundWindow(HWND(hwnd as *mut _)).as_bool() }
    }
}

#[cfg(not(target_os = "windows"))]
mod imp {
    use super::WindowContext;

    pub fn capture_foreground_and_cursor() -> WindowContext {
        WindowContext {
            hwnd: 0,
            cursor_x: 200,
            cursor_y: 200,
        }
    }

    pub fn clamp_to_monitor(cursor_x: i32, cursor_y: i32, _w: i32, _h: i32) -> (i32, i32) {
        (cursor_x, cursor_y)
    }

    pub fn send_ctrl_c() {}
    pub fn send_ctrl_v() {}
    pub fn restore_foreground_window(_hwnd: isize) -> bool {
        false
    }
}

pub use imp::{
    capture_foreground_and_cursor, clamp_to_monitor, restore_foreground_window, send_ctrl_c,
    send_ctrl_v,
};
