use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Manager};
use tauri_plugin_clipboard_manager::ClipboardExt;

use crate::win32;

#[derive(Debug, Clone, serde::Serialize)]
pub struct CaptureResult {
    pub text: String,
    pub captured_from_app: bool,
}

/// Captures selected text via Ctrl+C while preserving any existing plain-text clipboard contents.
pub fn capture_selection_preserving_clipboard(app: &AppHandle) -> CaptureResult {
    let clipboard = app.clipboard();
    let previous_text = clipboard.read_text().ok();

    // Clear clipboard so we can reliably detect whether the target app wrote new text on Ctrl+C.
    let _ = clipboard.clear();
    win32::send_ctrl_c();

    let mut captured = String::new();
    for _ in 0..8 {
        thread::sleep(Duration::from_millis(22));
        if let Ok(text) = clipboard.read_text() {
            if !text.is_empty() {
                captured = text;
                break;
            }
        }
    }

    // Restore original clipboard immediately so user data is never lost.
    if let Some(prev) = previous_text {
        let _ = clipboard.write_text(prev);
    } else {
        let _ = clipboard.clear();
    }

    let trimmed_non_empty = !captured.trim().is_empty();
    CaptureResult {
        text: captured,
        captured_from_app: trimmed_non_empty,
    }
}

/// Hides the Empathy Compiler popup, refocuses the original window, pastes rewritten text,
/// and restores the user's previous clipboard contents.
pub fn replace_selection_in_target(
    app: &AppHandle,
    target_hwnd: isize,
    rewritten_text: &str,
) -> Result<(), String> {
    let clipboard = app.clipboard();
    let previous_text = clipboard.read_text().ok();

    clipboard
        .write_text(rewritten_text.to_string())
        .map_err(|e| format!("Failed to write clipboard: {e}"))?;

    if let Some(window) = app.get_webview_window("main") {
        let _ = window.hide();
    }

    if !win32::restore_foreground_window(target_hwnd) {
        return Err("Could not refocus original window. Text is copied to clipboard—press Ctrl+V to paste.".to_string());
    }

    // Allow Windows & target editor time to settle focus before synthetic Ctrl+V.
    thread::sleep(Duration::from_millis(75));
    win32::send_ctrl_v();
    thread::sleep(Duration::from_millis(140));

    // Restore previous clipboard after paste finishes.
    if let Some(prev) = previous_text {
        let _ = clipboard.write_text(prev);
    }

    Ok(())
}
