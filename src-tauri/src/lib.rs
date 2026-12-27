mod clipboard;
mod commands;
mod gemini;
mod win32;

use std::sync::Mutex;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{Emitter, Manager, PhysicalPosition};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

use commands::AppState;

const POPUP_WIDTH: i32 = 400;
const POPUP_HEIGHT: i32 = 310;

fn show_and_focus_popup(app: &tauri::AppHandle, x: Option<i32>, y: Option<i32>) {
    if let Some(window) = app.get_webview_window("main") {
        if let (Some(px), Some(py)) = (x, y) {
            let (clamped_x, clamped_y) = win32::clamp_to_monitor(px, py, POPUP_WIDTH, POPUP_HEIGHT);
            let _ = window.set_position(PhysicalPosition::new(clamped_x, clamped_y));
        }
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn handle_global_trigger(app: &tauri::AppHandle) {
    let ctx = win32::capture_foreground_and_cursor();
    if let Some(state) = app.try_state::<AppState>() {
        if let Ok(mut guard) = state.target_hwnd.lock() {
            *guard = ctx.hwnd;
        }
    }

    let capture = clipboard::capture_selection_preserving_clipboard(app);
    show_and_focus_popup(app, Some(ctx.cursor_x), Some(ctx.cursor_y));
    let _ = app.emit("selection-captured", capture);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let shortcut = Shortcut::new(Some(Modifiers::CONTROL), Code::KeyN);

    tauri::Builder::default()
        .manage(AppState {
            target_hwnd: Mutex::new(0),
        })
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |app, triggered, event| {
                    if triggered == &shortcut && event.state() == ShortcutState::Pressed {
                        let app_handle = app.clone();
                        std::thread::spawn(move || {
                            handle_global_trigger(&app_handle);
                        });
                    }
                })
                .build(),
        )
        .setup(|app| {
            let shortcut = Shortcut::new(Some(Modifiers::CONTROL), Code::KeyN);
            app.global_shortcut().register(shortcut)?;

            let show_item = MenuItem::with_id(app, "show", "Open Empathy Compiler", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let tray_menu = Menu::with_items(app, &[&show_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&tray_menu)
                .tooltip("Empathy Compiler — Press Ctrl+N on selected text")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => show_and_focus_popup(app, None, None),
                    "quit" => app.exit(0),
                    _ => {}
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            let _ = tray_builder.build(app)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_backend_status,
            commands::transform_message,
            commands::copy_result,
            commands::replace_selection,
            commands::recapture_from_target,
            commands::hide_popup,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
