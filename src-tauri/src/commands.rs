use std::sync::Mutex;
use serde::Serialize;
use tauri::{AppHandle, State};
use tauri_plugin_clipboard_manager::ClipboardExt;

use crate::clipboard::{self, CaptureResult};
use crate::gemini::{self, TransformMode, TransformResponse};
use crate::win32;

pub struct AppState {
    pub target_hwnd: Mutex<isize>,
}

#[derive(Serialize)]
pub struct BackendStatus {
    pub app_name: String,
    pub version: String,
    pub platform: String,
    pub ready: bool,
    pub has_api_key: bool,
}

#[tauri::command]
pub fn get_backend_status() -> BackendStatus {
    let _ = dotenvy::dotenv();
    let has_api_key = std::env::var("GEMINI_API_KEY")
        .map(|k| !k.trim().is_empty() && k.trim() != "your_gemini_api_key_here")
        .unwrap_or(false);

    BackendStatus {
        app_name: "Empathy Compiler".to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
        platform: std::env::consts::OS.to_string(),
        ready: true,
        has_api_key,
    }
}

#[tauri::command]
pub async fn transform_message(
    text: String,
    mode: TransformMode,
    tone: String,
) -> Result<TransformResponse, String> {
    gemini::transform_with_gemini(&text, mode, &tone).await
}

#[tauri::command]
pub fn copy_result(app: AppHandle, text: String) -> Result<(), String> {
    app.clipboard()
        .write_text(text)
        .map_err(|e| format!("Clipboard write failed: {e}"))
}

#[tauri::command]
pub fn replace_selection(
    app: AppHandle,
    state: State<'_, AppState>,
    text: String,
) -> Result<(), String> {
    let hwnd = *state
        .target_hwnd
        .lock()
        .map_err(|_| "State lock failed".to_string())?;
    clipboard::replace_selection_in_target(&app, hwnd, &text)
}

#[tauri::command]
pub fn recapture_from_target(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<CaptureResult, String> {
    let hwnd = *state
        .target_hwnd
        .lock()
        .map_err(|_| "State lock failed".to_string())?;
    if hwnd == 0 {
        return Ok(CaptureResult {
            text: String::new(),
            captured_from_app: false,
        });
    }
    if win32::restore_foreground_window(hwnd) {
        std::thread::sleep(std::time::Duration::from_millis(60));
        Ok(clipboard::capture_selection_preserving_clipboard(&app))
    } else {
        Ok(CaptureResult {
            text: String::new(),
            captured_from_app: false,
        })
    }
}

#[tauri::command]
pub fn hide_popup(window: tauri::Window) -> Result<(), String> {
    window.hide().map_err(|e| e.to_string())
}
