// The tray icon and its menu. Every entry is a word, like the console's keys.
use std::sync::Mutex;
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, Wry};

pub struct Tray {
    menu: Menu<Wry>,
    pill: CheckMenuItem<Wry>,
    live: CheckMenuItem<Wry>,
    start: CheckMenuItem<Wry>,
    update: Mutex<Option<MenuItem<Wry>>>,
}

pub fn build(app: &AppHandle, start_on: bool) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, "show", "Show Cue", true, None::<&str>)?;
    let pill = CheckMenuItem::with_id(app, "pill", "Pill on top", true, false, None::<&str>)?;
    let live = CheckMenuItem::with_id(app, "live", "Live to call", true, false, None::<&str>)?;
    let start = CheckMenuItem::with_id(app, "start", "Start with Windows", true, start_on, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &pill, &live, &PredefinedMenuItem::separator(app)?, &start, &PredefinedMenuItem::separator(app)?, &quit])?;

    let icon = app.default_window_icon().cloned().ok_or_else(|| tauri::Error::AssetNotFound("icon".into()))?;
    TrayIconBuilder::with_id("cue")
        .icon(icon)
        .tooltip("Cue")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, e| match e.id().as_ref() {
            "show" => crate::show_main(app),
            "pill" => crate::set_pill(app, None),
            "live" => {
                // The console answers with its state, which sets the tick (see set_live).
                let on = app.state::<Tray>().live.is_checked().unwrap_or(false);
                let _ = app.emit(crate::TO_CONSOLE, serde_json::json!({ "type": "action", "name": "setLive", "arg": on }));
            }
            "start" => {
                let on = app.state::<Tray>().start.is_checked().unwrap_or(false);
                crate::set_autostart(app, on);
            }
            "update" => crate::open_site(app, "download/"),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, e| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                crate::show_main(tray.app_handle());
            }
        })
        .build(app)?;

    app.manage(Tray { menu, pill, live, start, update: Mutex::new(None) });
    Ok(())
}

pub fn set_pill(app: &AppHandle, on: bool) {
    if let Some(t) = app.try_state::<Tray>() {
        let _ = t.pill.set_checked(on);
    }
}

pub fn set_start(app: &AppHandle, on: bool) {
    if let Some(t) = app.try_state::<Tray>() {
        let _ = t.start.set_checked(on);
    }
}

/// Follows the console's Me only / Live switch. A click on the entry ticks it straight away; the
/// console's answer puts it right if the switch didn't change.
pub fn set_live(app: &AppHandle, on: bool) {
    if let Some(t) = app.try_state::<Tray>() {
        if t.live.is_checked().ok() != Some(on) {
            let _ = t.live.set_checked(on);
        }
    }
}

/// Adds "Version x is out" to the top of the menu (once).
pub fn update_out(app: &AppHandle, version: &str) {
    let Some(t) = app.try_state::<Tray>() else { return };
    let Ok(mut slot) = t.update.lock() else { return };
    if slot.is_some() {
        return;
    }
    if let Ok(item) = MenuItem::with_id(app, "update", format!("Version {version} is out"), true, None::<&str>) {
        if t.menu.insert(&item, 0).is_ok() {
            *slot = Some(item);
        }
    }
}
