//! The language of the keyboard, read from the system before any key is
//! typed (decision D-035). The status bar shows Arabic or English.
//! A page cannot ask the system this; it can only guess from typed letters.

/// "ar" when the keyboard of the window in front is set to Arabic, "en"
/// for any other language, None where the system cannot say.
///
/// The layout is read from the thread of the window that has the keyboard
/// focus. In the app that is the web view's own window, run by another
/// process, and Windows tells a new keyboard language (Alt+Shift) only to
/// that thread: the thread of the main window kept its first layout, and the
/// sign in the status bar stayed on English.
#[cfg(windows)]
pub fn keyboard_language() -> Option<&'static str> {
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::GetKeyboardLayout;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetForegroundWindow, GetGUIThreadInfo, GetWindowThreadProcessId, GUITHREADINFO,
    };
    // SAFETY: plain calls; the only pointer is to `info`, which lives here
    // and has its size set, as GetGUIThreadInfo requires.
    let layout = unsafe {
        let window = GetForegroundWindow();
        if window.is_null() {
            return None;
        }
        let thread = GetWindowThreadProcessId(window, std::ptr::null_mut());
        if thread == 0 {
            return None;
        }
        let mut info = GUITHREADINFO {
            cbSize: std::mem::size_of::<GUITHREADINFO>() as u32,
            ..Default::default()
        };
        let focused = if GetGUIThreadInfo(thread, &mut info) != 0 && !info.hwndFocus.is_null() {
            GetWindowThreadProcessId(info.hwndFocus, std::ptr::null_mut())
        } else {
            0
        };
        GetKeyboardLayout(if focused != 0 { focused } else { thread })
    };
    Some(language_of(layout as usize as u32))
}

#[cfg(not(windows))]
pub fn keyboard_language() -> Option<&'static str> {
    None
}

/// The low word of a keyboard layout is its language id; the low ten bits of
/// that are the primary language, 0x01 for Arabic (every Arabic country).
/// Used on Windows only; the tests run it everywhere.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn language_of(layout: u32) -> &'static str {
    if layout & 0x3ff == 0x01 {
        "ar"
    } else {
        "en"
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn arabic_layouts_of_every_country_are_arabic() {
        assert_eq!(language_of(0x0401_0401), "ar"); // Saudi Arabia
        assert_eq!(language_of(0x0c01_0c01), "ar"); // Egypt
        assert_eq!(language_of(0x1401_1401), "ar"); // Algeria
        assert_eq!(language_of(0x0409_0409), "en"); // United States
        assert_eq!(language_of(0x040c_040c), "en"); // French: not Arabic
    }
}
