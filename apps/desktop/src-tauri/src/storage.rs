//! Where the app keeps its own things (decision D-024):
//! the settings file, the recent files, the window's size and place, and the
//! copies of unsaved work kept for recovery after a crash.
//!
//! Normally everything is in the per-user folder under the app's identifier
//! (`%APPDATA%\io.github.qunaieer.rasf` on Windows, `~/Library/Application
//! Support/...` on macOS, `~/.config/...` on Linux).
//!
//! Portable mode: when a file named `rasf-settings.json` sits next to the
//! program, it is the settings file, and everything else the app writes goes
//! into a `rasf-data` folder beside it, the web engine's data included. The
//! app can then run from a USB stick and leave nothing on the computer.
//!
//! Nothing here is ever written into a file the user edits (decision D-008).

use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::files::{display_name, write_replacing};

/// The file next to the program that turns portable mode on.
pub const PORTABLE_SETTINGS: &str = "rasf-settings.json";
/// The folder next to the program for everything else, in portable mode.
pub const PORTABLE_DATA: &str = "rasf-data";

#[derive(Debug, Clone, PartialEq)]
pub struct Place {
    pub settings: PathBuf,
    /// Recent files, window state, recovery copies.
    pub data: PathBuf,
    /// The web engine's own data folder, when it must not be the default one.
    pub webview: Option<PathBuf>,
    pub portable: bool,
}

/// Portable when the settings file sits next to the program; the per-user
/// folder otherwise.
pub fn find_place(program_dir: Option<&Path>, user_dir: &Path) -> Place {
    if let Some(dir) = program_dir {
        let settings = dir.join(PORTABLE_SETTINGS);
        if settings.is_file() {
            let data = dir.join(PORTABLE_DATA);
            return Place {
                settings,
                webview: Some(data.join("webview")),
                data,
                portable: true,
            };
        }
    }
    Place {
        settings: user_dir.join("settings.json"),
        data: user_dir.to_path_buf(),
        webview: None,
        portable: false,
    }
}

// --- Settings -----------------------------------------------------------------

/// The settings text as stored, or None when there is none yet. The page
/// validates it; a damaged file never stops the start.
pub fn load_settings(place: &Place) -> Option<String> {
    let text = fs::read_to_string(&place.settings).ok()?;
    // An empty portable marker means "portable, nothing set yet".
    if text.trim().is_empty() {
        None
    } else {
        Some(text)
    }
}

/// Writes the settings text as given, safely.
pub fn save_settings(place: &Place, text: &str) -> io::Result<()> {
    if let Some(dir) = place.settings.parent() {
        fs::create_dir_all(dir)?;
    }
    write_replacing(&place.settings, text.as_bytes())
}

// --- Recent files -------------------------------------------------------------

pub const RECENT_LIMIT: usize = 10;

#[derive(Serialize, Deserialize, Default, Debug, PartialEq)]
pub struct Recent {
    pub paths: Vec<PathBuf>,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct RecentEntry {
    pub index: usize,
    pub name: String,
    /// The folder, to tell two files of the same name apart. Shown only.
    pub folder: String,
}

fn recent_file(place: &Place) -> PathBuf {
    place.data.join("recent.json")
}

pub fn load_recent(place: &Place) -> Recent {
    fs::read_to_string(recent_file(place))
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default()
}

fn save_recent(place: &Place, recent: &Recent) -> io::Result<()> {
    fs::create_dir_all(&place.data)?;
    let text = serde_json::to_string_pretty(recent).map_err(io::Error::other)?;
    write_replacing(&recent_file(place), text.as_bytes())
}

fn same_path(a: &Path, b: &Path) -> bool {
    crate::files::same_file_key(a) == crate::files::same_file_key(b)
}

/// Puts a file at the top of the recent files.
pub fn remember(place: &Place, path: &Path) -> io::Result<()> {
    let mut recent = load_recent(place);
    recent.paths.retain(|p| !same_path(p, path));
    recent.paths.insert(0, path.to_path_buf());
    recent.paths.truncate(RECENT_LIMIT);
    save_recent(place, &recent)
}

/// Takes a file off the recent files (it is gone, or the user asked).
pub fn forget(place: &Place, path: &Path) -> io::Result<()> {
    let mut recent = load_recent(place);
    recent.paths.retain(|p| !same_path(p, path));
    save_recent(place, &recent)
}

pub fn clear_recent(place: &Place) -> io::Result<()> {
    save_recent(place, &Recent::default())
}

/// The recent files that still exist, for the page to show.
pub fn recent_entries(place: &Place) -> Vec<RecentEntry> {
    load_recent(place)
        .paths
        .iter()
        .enumerate()
        .filter(|(_, p)| p.is_file())
        .map(|(index, p)| RecentEntry {
            index,
            name: display_name(p),
            folder: p
                .parent()
                .map(|d| d.to_string_lossy().into_owned())
                .unwrap_or_default(),
        })
        .collect()
}

// --- The last session -----------------------------------------------------------
//
// Which files were open, in the order of their tabs, and which was in front
// (decision D-066). Kept beside the recent files, never in the
// settings text: the page names open files by their numbers and gets numbers
// back, so it never holds a path (decision D-020). What the page wants to
// find again for a file (its direction mode, its caret) travels as a short
// text of the page's own that is stored as given.

/// More tabs than this are not kept.
pub const SESSION_LIMIT: usize = 200;
/// The longest text the page may keep for one file.
pub const SESSION_STATE_LIMIT: usize = 2000;

#[derive(Serialize, Deserialize, Default, Debug, PartialEq, Clone)]
pub struct SessionFile {
    pub path: PathBuf,
    #[serde(default)]
    pub state: String,
}

#[derive(Serialize, Deserialize, Default, Debug, PartialEq, Clone)]
pub struct Session {
    pub files: Vec<SessionFile>,
    /// The place in `files` of the file in front, if one of them was.
    #[serde(default)]
    pub active: Option<usize>,
}

fn session_file(place: &Place) -> PathBuf {
    place.data.join("session.json")
}

pub fn load_session(place: &Place) -> Session {
    fs::read_to_string(session_file(place))
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default()
}

pub fn save_session(place: &Place, session: &Session) -> io::Result<()> {
    let mut kept = session.clone();
    kept.files.truncate(SESSION_LIMIT);
    for file in &mut kept.files {
        if file.state.len() > SESSION_STATE_LIMIT {
            file.state.clear();
        }
    }
    kept.active = kept.active.filter(|&index| index < kept.files.len());
    fs::create_dir_all(&place.data)?;
    let text = serde_json::to_string_pretty(&kept).map_err(io::Error::other)?;
    write_replacing(&session_file(place), text.as_bytes())
}

/// The files of the last session, with the place of the one in front among
/// them. A file that is not there is kept too: the page shows its tab struck
/// through, since a network drive or a removable disk may only be out of
/// reach for now (D-096). Nothing is asked of the disk here, so a drive that
/// does not answer cannot hold up the start.
pub fn session_files(place: &Place) -> (Vec<SessionFile>, Option<usize>) {
    let session = load_session(place);
    let active = session.active.filter(|&index| index < session.files.len());
    (session.files, active)
}

// --- The window ---------------------------------------------------------------

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq)]
pub struct WindowState {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub maximized: bool,
}

fn window_file(place: &Place) -> PathBuf {
    place.data.join("window.json")
}

pub fn load_window(place: &Place) -> Option<WindowState> {
    let text = fs::read_to_string(window_file(place)).ok()?;
    let state: WindowState = serde_json::from_str(&text).ok()?;
    (state.width >= 200 && state.height >= 150).then_some(state)
}

pub fn save_window(place: &Place, state: &WindowState) -> io::Result<()> {
    fs::create_dir_all(&place.data)?;
    let text = serde_json::to_string(state).map_err(io::Error::other)?;
    write_replacing(&window_file(place), text.as_bytes())
}

/// True when at least a corner strip of the window (100 by 50 pixels) is on
/// one of the screens, so a window saved on a screen that is gone is not
/// put back out of reach.
pub fn visible_on(state: &WindowState, screens: &[(i32, i32, u32, u32)]) -> bool {
    screens.iter().any(|&(x, y, w, h)| {
        let right = x + w as i32;
        let bottom = y + h as i32;
        state.x + 100 <= right
            && state.x + state.width as i32 - 100 >= x
            && state.y >= y - 10
            && state.y + 50 <= bottom
    })
}

// --- Recovery after a crash ------------------------------------------------------

/// What is kept beside each copy of unsaved work.
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
pub struct RecoveryMeta {
    /// The name the tab showed.
    pub name: String,
    /// The file the work belongs to, if it had one. Kept here, on our side,
    /// so the page never hands us a path.
    pub path: Option<PathBuf>,
    /// The encoding the bytes are written in, so they read back the same.
    #[serde(default)]
    pub encoding: Option<String>,
}

fn recovery_dir(place: &Place) -> PathBuf {
    place.data.join("recovery")
}

/// A slot is the page's name for one open file's copy: letters, digits and
/// "-" only, so it can never name a file outside the recovery folder.
pub fn valid_slot(slot: &str) -> bool {
    !slot.is_empty()
        && slot.len() <= 64
        && slot.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
}

fn slot_paths(place: &Place, slot: &str) -> io::Result<(PathBuf, PathBuf)> {
    if !valid_slot(slot) {
        return Err(io::Error::other("Not a recovery slot"));
    }
    let dir = recovery_dir(place);
    Ok((
        dir.join(format!("{slot}.bin")),
        dir.join(format!("{slot}.json")),
    ))
}

pub fn save_recovery(
    place: &Place,
    slot: &str,
    meta: &RecoveryMeta,
    bytes: &[u8],
) -> io::Result<()> {
    let (bin, json) = slot_paths(place, slot)?;
    fs::create_dir_all(recovery_dir(place))?;
    write_replacing(&bin, bytes)?;
    let text = serde_json::to_string(meta).map_err(io::Error::other)?;
    write_replacing(&json, text.as_bytes())
}

pub fn clear_recovery(place: &Place, slot: &str) -> io::Result<()> {
    let (bin, json) = slot_paths(place, slot)?;
    for path in [bin, json] {
        match fs::remove_file(path) {
            Err(e) if e.kind() != io::ErrorKind::NotFound => return Err(e),
            _ => {}
        }
    }
    Ok(())
}

/// The copies left by a run that did not close normally.
pub fn list_recovery(place: &Place) -> Vec<(String, RecoveryMeta)> {
    let Ok(entries) = fs::read_dir(recovery_dir(place)) else {
        return Vec::new();
    };
    let mut found: Vec<(String, RecoveryMeta, std::time::SystemTime)> = entries
        .filter_map(|e| e.ok())
        .filter_map(|e| {
            let path = e.path();
            let slot = path.file_stem()?.to_string_lossy().into_owned();
            if path.extension()? != "json" || !valid_slot(&slot) {
                return None;
            }
            let meta: RecoveryMeta = serde_json::from_str(&fs::read_to_string(&path).ok()?).ok()?;
            let bin = recovery_dir(place).join(format!("{slot}.bin"));
            let time = fs::metadata(&bin).and_then(|m| m.modified()).ok()?;
            Some((slot, meta, time))
        })
        .collect();
    found.sort_by_key(|(_, _, time)| *time);
    found
        .into_iter()
        .map(|(slot, meta, _)| (slot, meta))
        .collect()
}

pub fn read_recovery(place: &Place, slot: &str) -> io::Result<Vec<u8>> {
    let (bin, _) = slot_paths(place, slot)?;
    fs::read(bin)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scratch(name: &str) -> PathBuf {
        let dir =
            std::env::temp_dir().join(format!("rasf-storage-test-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn the_last_session_is_kept_in_order_with_files_that_are_gone() {
        let root = scratch("session");
        let place = find_place(None, &root.join("user"));
        assert_eq!(load_session(&place), Session::default());
        assert_eq!(session_files(&place), (Vec::new(), None));

        let paths: Vec<PathBuf> = ["a.json", "b.md", "c.xml"]
            .iter()
            .map(|name| {
                let path = root.join(name);
                fs::write(&path, "x").unwrap();
                path
            })
            .collect();
        let session = Session {
            files: paths
                .iter()
                .enumerate()
                .map(|(index, path)| SessionFile {
                    path: path.clone(),
                    state: format!("state {index}"),
                })
                .collect(),
            active: Some(2),
        };
        save_session(&place, &session).unwrap();
        assert_eq!(load_session(&place), session);
        let (files, active) = session_files(&place);
        assert_eq!(files, session.files);
        assert_eq!(active, Some(2));

        // A file that is gone stays in its place (the page strikes its tab
        // through), and the one in front stays in front.
        fs::remove_file(&paths[0]).unwrap();
        fs::remove_file(&paths[2]).unwrap();
        let (files, active) = session_files(&place);
        assert_eq!(files, session.files);
        assert_eq!(active, Some(2));

        // A text that is too long is not kept; a place past the end is dropped.
        let long = Session {
            files: vec![SessionFile {
                path: paths[1].clone(),
                state: "x".repeat(SESSION_STATE_LIMIT + 1),
            }],
            active: Some(5),
        };
        save_session(&place, &long).unwrap();
        let kept = load_session(&place);
        assert_eq!(kept.files[0].state, "");
        assert_eq!(kept.active, None);
    }

    #[test]
    fn uses_the_user_folder_unless_a_settings_file_sits_next_to_the_program() {
        let root = scratch("place");
        let program = root.join("program");
        let user = root.join("user");
        fs::create_dir_all(&program).unwrap();
        let normal = find_place(Some(&program), &user);
        assert!(!normal.portable);
        assert_eq!(normal.settings, user.join("settings.json"));
        assert_eq!(normal.data, user);
        assert_eq!(normal.webview, None);

        fs::write(program.join(PORTABLE_SETTINGS), "").unwrap();
        let portable = find_place(Some(&program), &user);
        assert!(portable.portable);
        assert_eq!(portable.settings, program.join(PORTABLE_SETTINGS));
        assert_eq!(portable.data, program.join(PORTABLE_DATA));
        assert_eq!(
            portable.webview,
            Some(program.join(PORTABLE_DATA).join("webview"))
        );
        // An empty marker is "nothing set yet".
        assert_eq!(load_settings(&portable), None);
        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn keeps_the_settings_text_exactly_as_given() {
        let root = scratch("settings");
        let place = find_place(None, &root.join("user"));
        assert_eq!(load_settings(&place), None);
        // Unknown keys, Arabic and odd spacing all survive.
        let text = "{\n  \"language\": \"ar\",\n  \"future\": [1, \"نص\"]\n}";
        save_settings(&place, text).unwrap();
        assert_eq!(load_settings(&place).as_deref(), Some(text));
        // A damaged file is still handed to the page, which uses the defaults.
        fs::write(&place.settings, "{ not json").unwrap();
        assert_eq!(load_settings(&place).as_deref(), Some("{ not json"));
        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn recent_files_newest_first_without_repeats_and_only_existing() {
        let root = scratch("recent");
        let place = find_place(None, &root.join("user"));
        let files: Vec<PathBuf> = (0..12).map(|i| root.join(format!("f{i}.json"))).collect();
        for f in &files {
            fs::write(f, "{}").unwrap();
            remember(&place, f).unwrap();
        }
        remember(&place, &files[5]).unwrap();
        let entries = recent_entries(&place);
        assert_eq!(entries.len(), RECENT_LIMIT);
        assert_eq!(entries[0].name, "f5.json");
        assert_eq!(entries[1].name, "f11.json");
        assert_eq!(entries.iter().filter(|e| e.name == "f5.json").count(), 1);
        // A file that is gone is not offered.
        fs::remove_file(&files[11]).unwrap();
        let names: Vec<_> = recent_entries(&place).into_iter().map(|e| e.name).collect();
        assert!(!names.contains(&"f11.json".to_string()));
        forget(&place, &files[5]).unwrap();
        assert_ne!(recent_entries(&place)[0].name, "f5.json");
        clear_recent(&place).unwrap();
        assert!(recent_entries(&place).is_empty());
        // A damaged list is an empty list.
        fs::write(root.join("user").join("recent.json"), "[[").unwrap();
        assert!(recent_entries(&place).is_empty());
        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn window_state_round_trip_and_screen_check() {
        let root = scratch("window");
        let place = find_place(None, &root.join("user"));
        assert_eq!(load_window(&place), None);
        let state = WindowState {
            x: 100,
            y: 80,
            width: 1200,
            height: 800,
            maximized: true,
        };
        save_window(&place, &state).unwrap();
        assert_eq!(load_window(&place), Some(state));
        let screen = [(0, 0, 1920, 1080)];
        assert!(visible_on(&state, &screen));
        let gone = WindowState { x: 3000, ..state };
        assert!(!visible_on(&gone, &screen));
        let second = [(0, 0, 1920, 1080), (1920, 0, 1920, 1080)];
        assert!(visible_on(&gone, &second));
        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn recovery_copies_are_kept_listed_read_and_cleared() {
        let root = scratch("recovery");
        let place = find_place(None, &root.join("user"));
        assert!(list_recovery(&place).is_empty());
        let meta = RecoveryMeta {
            name: "ملف.json".into(),
            path: Some(root.join("ملف.json")),
            encoding: Some("utf-8".into()),
        };
        save_recovery(&place, "a1-b2", &meta, b"{\"x\": 1}\r\n").unwrap();
        save_recovery(
            &place,
            "c3",
            &RecoveryMeta {
                name: "Untitled".into(),
                path: None,
                encoding: None,
            },
            b"new",
        )
        .unwrap();
        let listed = list_recovery(&place);
        assert_eq!(listed.len(), 2);
        assert_eq!(listed[0], ("a1-b2".to_string(), meta));
        assert_eq!(read_recovery(&place, "a1-b2").unwrap(), b"{\"x\": 1}\r\n");
        clear_recovery(&place, "a1-b2").unwrap();
        clear_recovery(&place, "a1-b2").unwrap();
        assert_eq!(list_recovery(&place).len(), 1);
        // A slot can never name a file outside the recovery folder.
        assert!(!valid_slot("../settings"));
        assert!(!valid_slot(""));
        assert!(save_recovery(
            &place,
            "..",
            &RecoveryMeta {
                name: "x".into(),
                path: None,
                encoding: None,
            },
            b""
        )
        .is_err());
        fs::remove_dir_all(&root).unwrap();
    }
}
