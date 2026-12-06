// Cue for Windows: the console in a window of its own, with a tray icon, global shortcuts that keep
// working while a call app has focus, and an always-on-top Pill. The console is the same web app as
// the site (built into dist-desktop by scripts/desktop.mjs); it keeps the only audio engine and sends
// the call mix to VB-CABLE, which Slack, Zoom and Teams pick as their microphone.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod hotkeys;
mod tray;

use serde_json::json;
use tauri::webview::{NewWindowResponse, PermissionKind, PermissionResponse};
use tauri::{AppHandle, Emitter, Listener, LogicalSize, Manager, PhysicalPosition, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent, Wry};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_opener::OpenerExt;

/// Shortcuts, tray entries and the Pill window send these to the console (src/app/desktop.ts).
pub const TO_CONSOLE: &str = "cue:to-console";
/// The console's state, for the Pill window and the tray's Live tick.
pub const FROM_CONSOLE: &str = "cue:from-console";
const SITE: &str = "https://tanzir71.github.io/cue/";
/// Passed by "Start with Windows": start in the tray.
const HIDDEN: &str = "--hidden";
/// Tauri's own WebView2 switches, plus: sound may start without a press (Cue can start hidden with
/// Windows), and timers keep their pace while the console is hidden in the tray.
const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --autoplay-policy=no-user-gesture-required --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows";
const PILL_SIZE: (f64, f64) = (620.0, 132.0);

/// The app's own pages. Nothing else ever loads in its windows.
fn own(url: &Url) -> bool {
    url.scheme() == "https" && url.host_str() == Some("tauri.localhost")
}

/// Links out (Source, Sound credits, vb-cable.com) open in the default browser.
fn open_outside(app: &AppHandle, url: &Url) {
    if url.scheme() == "https" {
        let _ = app.opener().open_url(url.as_str(), None::<&str>);
    }
}

pub fn open_site(app: &AppHandle, path: &str) {
    if let Ok(url) = Url::parse(SITE).and_then(|u| u.join(path)) {
        open_outside(app, &url);
    }
}

fn window<'a>(app: &'a AppHandle, label: &str, page: &str) -> WebviewWindowBuilder<'a, Wry, AppHandle> {
    let nav = app.clone();
    let pop = app.clone();
    // Only the console uses the mic and camera. Navigation never leaves the app's own pages (below),
    // so this answers for them alone.
    let media = label == "main";
    WebviewWindowBuilder::new(app, label, WebviewUrl::App(page.into()))
        .use_https_scheme(true)
        .additional_browser_args(BROWSER_ARGS)
        // The pages are on this computer; never keep a copy, or an update could open last version's.
        .on_web_resource_request(|_, res| {
            res.headers_mut().insert(tauri::http::header::CACHE_CONTROL, tauri::http::HeaderValue::from_static("no-store"));
        })
        .on_navigation(move |url| {
            if own(url) {
                return true;
            }
            open_outside(&nav, url);
            false
        })
        .on_new_window(move |url, _| {
            open_outside(&pop, &url);
            NewWindowResponse::Deny
        })
        .on_permission_request(move |_, kind| match kind {
            PermissionKind::Microphone | PermissionKind::Camera if media => PermissionResponse::Allow,
            PermissionKind::Microphone | PermissionKind::Camera => PermissionResponse::Deny,
            _ => PermissionResponse::Default,
        })
}

pub fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

/// Shows or hides the Pill window (`None` toggles). It is made the first time it is shown.
pub fn set_pill(app: &AppHandle, on: Option<bool>) {
    let existing = app.get_webview_window("pill");
    let visible = existing.as_ref().and_then(|w| w.is_visible().ok()).unwrap_or(false);
    let on = on.unwrap_or(!visible);
    tray::set_pill(app, on);
    match (existing, on) {
        (Some(w), true) => {
            let _ = w.show();
        }
        (Some(w), false) => {
            let _ = w.hide();
        }
        (None, true) => {
            let built = window(app, "pill", "desktop/pill.html")
                .title("Cue Pill")
                .inner_size(PILL_SIZE.0, PILL_SIZE.1)
                .decorations(false)
                .resizable(false)
                .maximizable(false)
                .minimizable(false)
                .always_on_top(true)
                .skip_taskbar(true)
                .focused(false)
                .visible(false)
                .build();
            match built {
                Ok(w) => {
                    place_pill(&w);
                    let _ = w.show();
                }
                Err(_) => tray::set_pill(app, false),
            }
        }
        (None, false) => {}
    }
}

/// Bottom centre of the main screen, above the taskbar.
fn place_pill(w: &WebviewWindow) {
    let Ok(Some(m)) = w.primary_monitor() else { return };
    let area = m.work_area();
    let scale = m.scale_factor();
    let (pw, ph) = ((PILL_SIZE.0 * scale) as i32, (PILL_SIZE.1 * scale) as i32);
    let x = area.position.x + (area.size.width as i32 - pw) / 2;
    let y = area.position.y + area.size.height as i32 - ph - (24.0 * scale) as i32;
    let _ = w.set_position(PhysicalPosition::new(x, y));
}

pub fn set_autostart(app: &AppHandle, on: bool) {
    let a = app.autolaunch();
    let _ = if on { a.enable() } else { a.disable() };
    tray::set_start(app, a.is_enabled().unwrap_or(false));
}

#[tauri::command]
fn show_console(app: AppHandle) {
    show_main(&app);
}

// Windows can only be made from an async command (a sync one would block the thread they need).
#[tauri::command]
async fn pill(app: AppHandle, on: Option<bool>) {
    set_pill(&app, on);
}

/// Fits the calling window to its content (the console's size, or the Pill).
#[tauri::command]
fn fit(window: WebviewWindow, w: f64, h: f64) {
    let ok = |v: f64| v.is_finite() && (40.0..=4000.0).contains(&v);
    if ok(w) && ok(h) {
        let _ = window.set_size(LogicalSize::new(w, h));
    }
}

/// "Start with Windows": reads it, or sets it and returns what it is now.
#[tauri::command]
fn autostart(app: AppHandle, on: Option<bool>) -> bool {
    if let Some(on) = on {
        set_autostart(&app, on);
    }
    app.autolaunch().is_enabled().unwrap_or(false)
}

/// The console found a newer version on the site (`desktop/version.json`).
#[tauri::command]
fn version_out(app: AppHandle, version: String) {
    if !version.is_empty() && version.len() <= 20 && version.chars().all(|c| c.is_ascii_digit() || c == '.') {
        tray::update_out(&app, &version);
    }
}

fn main() {
    tauri::Builder::default()
        // A second launch (the Start menu, the installer's "Run Cue") brings this one forward.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show_main(app)))
        .plugin(tauri_plugin_autostart::Builder::new().args([HIDDEN]).build())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![show_console, pill, fit, autostart, version_out])
        .setup(|app| {
            let handle = app.handle().clone();
            let hidden = std::env::args().any(|a| a == HIDDEN);
            window(&handle, "main", "app/index.html")
                .title("Cue")
                .inner_size(372.0, 628.0)
                .resizable(false)
                .maximizable(false)
                .center()
                .visible(!hidden)
                .build()?;

            let start_on = handle.autolaunch().is_enabled().unwrap_or(false);
            tray::build(&handle, start_on)?;

            // The tray's Live tick follows the console.
            let h = handle.clone();
            app.listen_any(FROM_CONSOLE, move |e| {
                if let Ok(v) = serde_json::from_str::<serde_json::Value>(e.payload()) {
                    if let Some(live) = v.pointer("/state/live").and_then(|x| x.as_bool()) {
                        tray::set_live(&h, live);
                    }
                }
            });

            #[cfg(windows)]
            {
                let h = handle.clone();
                hotkeys::start(move |o| match o {
                    hotkeys::Out::Command(name) => {
                        let _ = h.emit(TO_CONSOLE, json!({ "type": "command", "name": name }));
                    }
                    hotkeys::Out::Action(name) => {
                        let _ = h.emit(TO_CONSOLE, json!({ "type": "action", "name": name }));
                    }
                    hotkeys::Out::Pill => set_pill(&h, None),
                });
            }
            Ok(())
        })
        // Closing a window hides it: Cue keeps playing from the tray until Quit.
        .on_window_event(|w, e| {
            if let WindowEvent::CloseRequested { api, .. } = e {
                api.prevent_close();
                let _ = w.hide();
                if w.label() == "pill" {
                    tray::set_pill(w.app_handle(), false);
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("Cue couldn't start");
}
