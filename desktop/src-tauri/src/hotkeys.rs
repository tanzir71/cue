// Global shortcuts that work while another app (Slack, Zoom, Teams) has focus: Ctrl+Shift with a
// top-row digit. A low-level keyboard hook sees key-up as well as key-down, which RegisterHotKey
// doesn't, so Ctrl+Shift+5 bleeps for as long as it is held. Matched keys are swallowed so the app
// in front never sees them; every other key passes through untouched.

/// What a shortcut asks for.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Out {
    /// A console command (src/bridge/protocol.ts, COMMANDS).
    Command(&'static str),
    /// A Pill action (src/bridge/protocol.ts, REMOTE_ACTIONS).
    Action(&'static str),
    /// Show or hide the Pill window. The shell handles this itself.
    Pill,
}

#[derive(Debug, Clone, Copy, Default)]
pub struct Mods {
    pub ctrl: bool,
    pub shift: bool,
    pub alt: bool,
    pub win: bool,
}

const VK_0: u32 = 0x30;
const VK_9: u32 = 0x39;
const VK_SHIFT: u32 = 0x10;
const VK_CONTROL: u32 = 0x11;
const VK_LSHIFT: u32 = 0xA0;
const VK_RSHIFT: u32 = 0xA1;
const VK_LCONTROL: u32 = 0xA2;
const VK_RCONTROL: u32 = 0xA3;

/// The digit's shortcut, pressed with Ctrl+Shift.
pub fn shortcut(digit: u32) -> Out {
    match digit {
        1 => Out::Command("pad-1"),
        2 => Out::Command("pad-2"),
        3 => Out::Command("pad-3"),
        4 => Out::Command("pad-4"),
        5 => Out::Action("bleepDown"),
        6 => Out::Command("stop"),
        7 => Out::Command("mute"),
        8 => Out::Command("category"),
        9 => Out::Command("live"),
        _ => Out::Pill,
    }
}

/// The keys this hook has taken, so their key-up is taken too and auto-repeat fires once.
#[derive(Debug, Default)]
pub struct Keys {
    held: [bool; 10],
    bleeping: bool,
}

impl Keys {
    /// One key event. Returns whether to swallow it, and what it asks for.
    pub fn key(&mut self, vk: u32, down: bool, m: Mods) -> (bool, Option<Out>) {
        if (VK_0..=VK_9).contains(&vk) {
            let d = (vk - VK_0) as usize;
            if down {
                if self.held[d] {
                    return (true, None);
                }
                if !(m.ctrl && m.shift) || m.alt || m.win {
                    return (false, None);
                }
                self.held[d] = true;
                if d == 5 {
                    self.bleeping = true;
                }
                return (true, Some(shortcut(d as u32)));
            }
            if !self.held[d] {
                return (false, None);
            }
            self.held[d] = false;
            if d == 5 && self.bleeping {
                self.bleeping = false;
                return (true, Some(Out::Action("bleepUp")));
            }
            return (true, None);
        }
        // Letting go of Ctrl or Shift ends a held bleep; the modifier itself goes through.
        let modifier = matches!(vk, VK_SHIFT | VK_CONTROL | VK_LSHIFT | VK_RSHIFT | VK_LCONTROL | VK_RCONTROL);
        if modifier && !down && self.bleeping {
            self.bleeping = false;
            return (false, Some(Out::Action("bleepUp")));
        }
        (false, None)
    }
}

#[cfg(windows)]
pub use hook::start;

#[cfg(windows)]
mod hook {
    use super::{Keys, Mods, Out};
    use std::sync::mpsc::{channel, Sender};
    use std::sync::{Mutex, OnceLock};
    use windows_sys::Win32::Foundation::{LPARAM, LRESULT, WPARAM};
    use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_CONTROL, VK_LWIN, VK_MENU, VK_RWIN, VK_SHIFT};
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        CallNextHookEx, DispatchMessageW, GetMessageW, SetWindowsHookExW, TranslateMessage, HC_ACTION, KBDLLHOOKSTRUCT, MSG, WH_KEYBOARD_LL, WM_KEYDOWN, WM_SYSKEYDOWN,
    };

    static KEYS: Mutex<Keys> = Mutex::new(Keys { held: [false; 10], bleeping: false });
    static OUT: OnceLock<Sender<Out>> = OnceLock::new();

    fn pressed(vk: u16) -> bool {
        (unsafe { GetAsyncKeyState(vk as i32) } as u16 & 0x8000) != 0
    }

    unsafe extern "system" fn proc(code: i32, w: WPARAM, l: LPARAM) -> LRESULT {
        if code == HC_ACTION as i32 && l != 0 {
            let k = &*(l as *const KBDLLHOOKSTRUCT);
            let down = matches!(w as u32, WM_KEYDOWN | WM_SYSKEYDOWN);
            let m = Mods { ctrl: pressed(VK_CONTROL), shift: pressed(VK_SHIFT), alt: pressed(VK_MENU), win: pressed(VK_LWIN) || pressed(VK_RWIN) };
            let (swallow, out) = match KEYS.lock() {
                Ok(mut keys) => keys.key(k.vkCode, down, m),
                Err(_) => (false, None),
            };
            if let (Some(o), Some(tx)) = (out, OUT.get()) {
                let _ = tx.send(o);
            }
            if swallow {
                return 1;
            }
        }
        CallNextHookEx(std::ptr::null_mut(), code, w, l)
    }

    /// Installs the hook on its own thread (it needs a message loop) and calls `on` for every
    /// shortcut on another thread, so the hook itself returns at once.
    pub fn start(on: impl Fn(Out) + Send + 'static) {
        let (tx, rx) = channel::<Out>();
        if OUT.set(tx).is_err() {
            return;
        }
        std::thread::spawn(move || {
            for o in rx {
                on(o);
            }
        });
        std::thread::spawn(|| unsafe {
            let hook = SetWindowsHookExW(WH_KEYBOARD_LL, Some(proc), GetModuleHandleW(std::ptr::null()), 0);
            if hook.is_null() {
                return;
            }
            let mut msg: MSG = std::mem::zeroed();
            while GetMessageW(&mut msg, std::ptr::null_mut(), 0, 0) > 0 {
                TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const CS: Mods = Mods { ctrl: true, shift: true, alt: false, win: false };
    const NONE: Mods = Mods { ctrl: false, shift: false, alt: false, win: false };

    #[test]
    fn digits_map_to_shortcuts() {
        let want = [
            (0x31, Out::Command("pad-1")),
            (0x34, Out::Command("pad-4")),
            (0x35, Out::Action("bleepDown")),
            (0x36, Out::Command("stop")),
            (0x37, Out::Command("mute")),
            (0x38, Out::Command("category")),
            (0x39, Out::Command("live")),
            (0x30, Out::Pill),
        ];
        for (vk, out) in want {
            let mut k = Keys::default();
            assert_eq!(k.key(vk, true, CS), (true, Some(out)), "vk {vk:#x}");
            assert_eq!(k.key(vk, false, CS).0, true, "key-up of a taken key is taken too");
        }
    }

    #[test]
    fn other_combinations_pass_through() {
        let mut k = Keys::default();
        assert_eq!(k.key(0x31, true, NONE), (false, None));
        assert_eq!(k.key(0x31, false, NONE), (false, None));
        assert_eq!(k.key(0x31, true, Mods { ctrl: true, ..NONE }), (false, None));
        assert_eq!(k.key(0x31, true, Mods { shift: true, ..NONE }), (false, None));
        // Ctrl+Alt is AltGr on many layouts; never take it.
        assert_eq!(k.key(0x31, true, Mods { alt: true, ..CS }), (false, None));
        assert_eq!(k.key(0x31, true, Mods { win: true, ..CS }), (false, None));
        // Letters and the number pad are not shortcuts.
        assert_eq!(k.key(0x41, true, CS), (false, None));
        assert_eq!(k.key(0x61, true, CS), (false, None));
    }

    #[test]
    fn auto_repeat_fires_once() {
        let mut k = Keys::default();
        assert_eq!(k.key(0x31, true, CS), (true, Some(Out::Command("pad-1"))));
        assert_eq!(k.key(0x31, true, CS), (true, None));
        assert_eq!(k.key(0x31, true, CS), (true, None));
        assert_eq!(k.key(0x31, false, CS), (true, None));
        assert_eq!(k.key(0x31, true, CS), (true, Some(Out::Command("pad-1"))));
    }

    #[test]
    fn bleep_holds_until_the_digit_is_released() {
        let mut k = Keys::default();
        assert_eq!(k.key(0x35, true, CS), (true, Some(Out::Action("bleepDown"))));
        assert_eq!(k.key(0x35, true, CS), (true, None));
        assert_eq!(k.key(0x35, false, CS), (true, Some(Out::Action("bleepUp"))));
    }

    #[test]
    fn bleep_ends_when_a_modifier_is_released_first() {
        let mut k = Keys::default();
        assert_eq!(k.key(0x35, true, CS), (true, Some(Out::Action("bleepDown"))));
        // Shift up: the bleep ends, Shift itself goes through.
        assert_eq!(k.key(0xA0, false, Mods { shift: false, ..CS }), (false, Some(Out::Action("bleepUp"))));
        // The digit's own key-up is still taken (its key-down was), and doesn't bleep again.
        assert_eq!(k.key(0x35, false, Mods { ctrl: true, ..NONE }), (true, None));
        // Modifiers without a bleep pass through quietly.
        assert_eq!(k.key(0xA2, false, NONE), (false, None));
    }
}
