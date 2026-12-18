//! The Rust side of the desktop app.
//!
//! The window shows apps/web's built site. A script built from
//! apps/desktop/src/inject.ts runs before the page and gives it a desktop
//! host, which calls the commands below.
//!
//! - files.rs: the files the user chose, by number; safe writing.
//! - storage.rs: settings file, portable mode, recent files, window state,
//!   recovery copies (decision D-024).
//! - keyboard.rs: the keyboard's language.
//! - fonts.rs: the fonts installed on the system (D-094).
//! - outside.rs: opening a link of the Markdown preview, and reading a
//!   picture stored beside an open file.
//!
//! Bytes travel unchanged in both directions: turning them into text and back
//! is the job of @rasf/core in the page (decision D-008).
//!
//! Every command that reads or writes the disk is `async` or
//! `command(async)`. A plain command runs on the main thread, which also runs
//! the window: on Windows, while it waits for the disk, keys pile up and reach
//! the page all at once seconds later. The page asks to keep the session at
//! every pause in typing, so a slow disk was felt as typed text not appearing.
//!
//! Environment variables, for measurements and CI screenshots:
//!   RASF_START_QUERY       address parameters for the page, e.g. "fixture=json/content.json"
//!   RASF_READY_FILE        when the page is ready, write {"readyMs": ...} to this path
//!   RASF_EXIT_WHEN_READY   "1": quit as soon as the page is ready

mod files;
mod fonts;
mod keyboard;
mod outside;
mod storage;
mod updates;

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};
use std::time::Instant;

use notify::{RecursiveMode, Watcher};
use serde::Serialize;
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{
    AppHandle, DragDropEvent, Emitter, Manager, PhysicalPosition, PhysicalSize, State, WebviewUrl,
    WebviewWindow, WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_dialog::DialogExt;

use files::{failed, modified, not_open, parse_id, FileError, FilesState, HostFileDto};
use storage::{Place, RecoveryMeta, WindowState};

/// Built by `npm run build -w @rasf/desktop` before the Rust build.
const INJECT_SCRIPT: &str = include_str!("../../dist/inject.js");

static STARTED: OnceLock<Instant> = OnceLock::new();

/// Files opened from outside the page (start arguments, a second start,
/// dropped on the window) that the page has not taken yet.
#[derive(Default)]
struct Opened(Mutex<Vec<HostFileDto>>);

#[derive(Serialize, Clone)]
struct FileChanged {
    id: String,
    kind: &'static str,
}

fn header<'a>(request: &'a Request<'_>, name: &str) -> Option<&'a str> {
    request.headers().get(name).and_then(|v| v.to_str().ok())
}

// --- Files -------------------------------------------------------------------

/// Registers a file the user chose and puts it at the top of the recent files.
fn choose(app: &AppHandle, path: PathBuf) -> HostFileDto {
    let place = app.state::<Place>();
    let _ = storage::remember(&place, &path);
    app.state::<FilesState>().lock().unwrap().register(path)
}

#[tauri::command]
async fn pick_file(app: AppHandle) -> Result<Option<HostFileDto>, FileError> {
    let Some(picked) = app.dialog().file().blocking_pick_file() else {
        return Ok(None);
    };
    let path = picked.into_path().map_err(|e| failed(e.to_string()))?;
    Ok(Some(choose(&app, path)))
}

#[tauri::command]
async fn choose_save_path(
    app: AppHandle,
    suggested_name: String,
) -> Result<Option<HostFileDto>, FileError> {
    let Some(picked) = app
        .dialog()
        .file()
        .set_file_name(&suggested_name)
        .blocking_save_file()
    else {
        return Ok(None);
    };
    let path = picked.into_path().map_err(|e| failed(e.to_string()))?;
    Ok(Some(choose(&app, path)))
}

/// The file's name and whether it can be written in place, as it is now.
#[tauri::command]
async fn file_info(files: State<'_, FilesState>, id: String) -> Result<HostFileDto, FileError> {
    let id = parse_id(&id)?;
    files.lock().unwrap().dto(id).ok_or_else(not_open)
}

#[tauri::command]
async fn read_file(files: State<'_, FilesState>, id: String) -> Result<Response, FileError> {
    let id = parse_id(&id)?;
    let path = files.lock().unwrap().path(id).ok_or_else(not_open)?;
    let bytes = fs::read(&path)?;
    if let Some(entry) = files.lock().unwrap().entries.get_mut(&id) {
        entry.seen = modified(&path);
        entry.exists = true;
    }
    Ok(Response::new(bytes))
}

#[tauri::command]
async fn write_file(request: Request<'_>, files: State<'_, FilesState>) -> Result<(), FileError> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err(failed("Expected the file content as raw bytes"));
    };
    let id = header(&request, "x-file-id")
        .ok_or_else(not_open)
        .and_then(parse_id)?;
    // Hold the lock for the whole write so the watcher sees the new
    // modification time and does not report our own save as an outside change.
    let mut files = files.lock().unwrap();
    let entry = files.entries.get_mut(&id).ok_or_else(not_open)?;
    files::write_replacing(&entry.path, bytes)?;
    entry.seen = modified(&entry.path);
    entry.exists = true;
    Ok(())
}

#[tauri::command]
async fn watch_file(
    app: AppHandle,
    files: State<'_, FilesState>,
    id: String,
) -> Result<(), FileError> {
    let id = parse_id(&id)?;
    let mut files = files.lock().unwrap();
    let entry = files.entries.get_mut(&id).ok_or_else(not_open)?;
    if entry.watcher.is_some() {
        return Ok(());
    }
    if entry.seen.is_none() {
        entry.seen = modified(&entry.path);
    }
    let handle = app.clone();
    let mut watcher = notify::recommended_watcher(move |result: notify::Result<notify::Event>| {
        if result.is_ok() {
            check_outside_change(&handle, id);
        }
    })
    .map_err(|e| failed(e.to_string()))?;
    // Watch the folder, not the file: a save by another program often
    // replaces the file, which would end a watch on the file itself.
    let folder = entry
        .path
        .parent()
        .map(Path::to_path_buf)
        .unwrap_or_default();
    watcher
        .watch(&folder, RecursiveMode::NonRecursive)
        .map_err(|e| failed(e.to_string()))?;
    entry.watcher = Some(watcher);
    Ok(())
}

#[tauri::command]
async fn unwatch_file(files: State<'_, FilesState>, id: String) -> Result<(), FileError> {
    let id = parse_id(&id)?;
    if let Some(entry) = files.lock().unwrap().entries.get_mut(&id) {
        entry.watcher = None;
    }
    Ok(())
}

/// Compares the file with what we last saw and tells the page if it changed.
fn check_outside_change(app: &AppHandle, id: u64) {
    let state = app.state::<FilesState>();
    let mut files = state.lock().unwrap();
    let Some(entry) = files.entries.get_mut(&id) else {
        return;
    };
    let kind = if !entry.path.exists() {
        if !entry.exists {
            return;
        }
        entry.exists = false;
        "deleted"
    } else {
        let now = modified(&entry.path);
        if entry.exists && now == entry.seen {
            return;
        }
        entry.exists = true;
        entry.seen = now;
        "modified"
    };
    let _ = app.emit(
        "file-changed",
        FileChanged {
            id: id.to_string(),
            kind,
        },
    );
}

// --- Files from outside the page ------------------------------------------------

/// The paths among start arguments that name files (not options).
fn file_arguments<I: IntoIterator<Item = String>>(args: I, cwd: &Path) -> Vec<PathBuf> {
    args.into_iter()
        .skip(1)
        .filter(|a| !a.starts_with('-'))
        .map(|a| {
            let p = PathBuf::from(a);
            if p.is_absolute() {
                p
            } else {
                cwd.join(p)
            }
        })
        .filter(|p| p.is_file())
        .collect()
}

/// Opens files the user chose outside the page: they become chosen files and
/// the page is told to take them.
fn open_from_outside(app: &AppHandle, paths: Vec<PathBuf>) {
    if paths.is_empty() {
        return;
    }
    let opened: Vec<HostFileDto> = paths.into_iter().map(|p| choose(app, p)).collect();
    app.state::<Opened>().0.lock().unwrap().extend(opened);
    let _ = app.emit("files-opened", ());
}

#[tauri::command]
fn take_opened_files(opened: State<'_, Opened>) -> Vec<HostFileDto> {
    std::mem::take(&mut *opened.0.lock().unwrap())
}

// --- Recent files ---------------------------------------------------------------

#[tauri::command(async)]
fn recent_files(place: State<'_, Place>) -> Vec<storage::RecentEntry> {
    storage::recent_entries(&place)
}

/// Opens one of the recent files, by its place in the list and its name (so
/// a list that changed in between cannot open another file).
#[tauri::command(async)]
fn open_recent(app: AppHandle, index: usize, name: String) -> Result<HostFileDto, FileError> {
    let place = app.state::<Place>();
    let path = storage::load_recent(&place)
        .paths
        .get(index)
        .cloned()
        .filter(|p| files::display_name(p) == name)
        .ok_or_else(not_open)?;
    if !path.is_file() {
        let _ = storage::forget(&place, &path);
        return Err(FileError {
            reason: "not-found",
            message: format!("{name} is no longer there"),
        });
    }
    Ok(choose(&app, path))
}

#[tauri::command(async)]
fn clear_recent(place: State<'_, Place>) -> Result<(), FileError> {
    Ok(storage::clear_recent(&place)?)
}

// --- The last session -------------------------------------------------------------

/// One open file as the page names it: its number, and a short text of the
/// page's own to find again at the next start.
#[derive(serde::Deserialize)]
struct SessionEntry {
    id: String,
    #[serde(default)]
    state: String,
}

#[derive(Serialize)]
struct RestoredFile {
    file: HostFileDto,
    state: String,
    /// The folder, shown only: where a file that is gone was.
    folder: String,
}

#[derive(Serialize)]
struct RestoredSession {
    files: Vec<RestoredFile>,
    active: Option<usize>,
}

/// Remembers which files are open, in the order of their tabs, and which is
/// in front. The page names them by their numbers; the paths are looked up
/// here (decision D-020). A number that is not known is left out.
#[tauri::command(async)]
fn save_session(
    files: State<'_, FilesState>,
    place: State<'_, Place>,
    entries: Vec<SessionEntry>,
    active: Option<usize>,
) -> Result<(), FileError> {
    let mut session = storage::Session::default();
    {
        let known = files.lock().unwrap();
        for (index, entry) in entries.into_iter().enumerate() {
            let Some(path) = entry.id.parse().ok().and_then(|id| known.path(id)) else {
                continue;
            };
            if active == Some(index) {
                session.active = Some(session.files.len());
            }
            session.files.push(storage::SessionFile {
                path,
                state: entry.state,
            });
        }
    }
    Ok(storage::save_session(&place, &session)?)
}

/// The files of the last session, those that are gone too, each with its number
/// for this run and the text the page kept for it.
#[tauri::command(async)]
fn load_session(files: State<'_, FilesState>, place: State<'_, Place>) -> RestoredSession {
    let (kept, active) = storage::session_files(&place);
    let mut known = files.lock().unwrap();
    RestoredSession {
        files: kept
            .into_iter()
            .map(|file| RestoredFile {
                folder: file
                    .path
                    .parent()
                    .map(|d| d.to_string_lossy().into_owned())
                    .unwrap_or_default(),
                file: known.register(file.path),
                state: file.state,
            })
            .collect(),
        active,
    }
}

// --- Settings ---------------------------------------------------------------------

#[tauri::command(async)]
fn load_settings(place: State<'_, Place>) -> Option<String> {
    storage::load_settings(&place)
}

#[tauri::command(async)]
fn save_settings(place: State<'_, Place>, text: String) -> Result<(), FileError> {
    Ok(storage::save_settings(&place, &text)?)
}

#[derive(Serialize)]
struct StorageInfo {
    portable: bool,
    /// This build can look for new versions.
    updates: bool,
}

#[tauri::command]
fn storage_info(place: State<'_, Place>) -> StorageInfo {
    StorageInfo {
        portable: place.portable,
        updates: updates::enabled(),
    }
}

// --- Recovery after a crash ---------------------------------------------------------

/// Keeps a copy of a file's unsaved work: the bytes as the body, the slot,
/// the tab's name and the file's number in headers. The file's path is looked
/// up here, never taken from the page.
#[tauri::command]
async fn save_recovery(
    request: Request<'_>,
    place: State<'_, Place>,
    files: State<'_, FilesState>,
) -> Result<(), FileError> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err(failed("Expected the content as raw bytes"));
    };
    let slot = header(&request, "x-slot").ok_or_else(|| failed("No slot"))?;
    let name = outside::percent_decode(header(&request, "x-name").unwrap_or(""));
    let path = match header(&request, "x-file-id") {
        Some(id) => Some(
            files
                .lock()
                .unwrap()
                .path(parse_id(id)?)
                .ok_or_else(not_open)?,
        ),
        None => None,
    };
    let encoding = header(&request, "x-encoding").map(String::from);
    Ok(storage::save_recovery(
        &place,
        slot,
        &RecoveryMeta {
            name,
            path,
            encoding,
        },
        bytes,
    )?)
}

#[tauri::command]
async fn clear_recovery(place: State<'_, Place>, slot: String) -> Result<(), FileError> {
    Ok(storage::clear_recovery(&place, &slot)?)
}

#[derive(Serialize)]
struct RecoveryItem {
    slot: String,
    name: String,
    encoding: Option<String>,
    /// The file the work belongs to, when it had one and it still exists.
    file: Option<HostFileDto>,
}

#[tauri::command(async)]
fn list_recovery(app: AppHandle) -> Vec<RecoveryItem> {
    let place = app.state::<Place>();
    storage::list_recovery(&place)
        .into_iter()
        .map(|(slot, meta)| RecoveryItem {
            slot,
            name: meta.name,
            encoding: meta.encoding,
            file: meta
                .path
                .filter(|p| p.is_file())
                .map(|p| app.state::<FilesState>().lock().unwrap().register(p)),
        })
        .collect()
}

#[tauri::command]
async fn read_recovery(place: State<'_, Place>, slot: String) -> Result<Response, FileError> {
    Ok(Response::new(storage::read_recovery(&place, &slot)?))
}

// --- The window ----------------------------------------------------------------------

#[tauri::command]
fn keyboard_language() -> Option<&'static str> {
    keyboard::keyboard_language()
}

/// The fonts installed on the system, each family once, with whether it has
/// Arabic letters. Read from the disk the first time: off the main thread.
#[tauri::command(async)]
fn system_fonts() -> Vec<fonts::SystemFont> {
    fonts::system_fonts().to_vec()
}

// --- The Markdown preview ------------------------------------------------------

/// Opens a link of the preview in the system's browser or mail program. Only
/// a web or an e-mail address is handed on (outside.rs).
#[tauri::command(async)]
fn open_link(address: String) -> Result<(), FileError> {
    outside::open_link(&address).map_err(FileError::from)
}

/// A picture stored beside a file the user has open, by its address as
/// written in that file. The page still names the open file by its number
/// and never sends a whole path of its own (decision D-020): the picture is
/// looked for from the folder of that file. Its kind is said in a header.
#[tauri::command]
async fn read_picture(
    files: State<'_, FilesState>,
    id: String,
    path: String,
) -> Result<Response, FileError> {
    let id = parse_id(&id)?;
    let file = files.lock().unwrap().path(id).ok_or_else(not_open)?;
    let picture = outside::picture_beside(&file, &path).ok_or_else(|| FileError {
        reason: "not-found",
        message: "Not a picture beside this file".into(),
    })?;
    let info = fs::metadata(&picture)?;
    if !info.is_file() {
        return Err(FileError {
            reason: "not-found",
            message: "Not a picture beside this file".into(),
        });
    }
    if info.len() > outside::MAX_PICTURE {
        return Err(failed("The picture is too large to show"));
    }
    // The first byte says how long the name of the kind is; the picture follows it.
    let kind = outside::picture_kind(&picture).as_bytes();
    let mut bytes = Vec::with_capacity(1 + kind.len() + info.len() as usize);
    bytes.push(kind.len() as u8);
    bytes.extend_from_slice(kind);
    bytes.extend_from_slice(&fs::read(&picture)?);
    Ok(Response::new(bytes))
}

/// Remembers the window's size and place. While maximised, the size it had
/// before is kept, so restoring later gives that back.
fn remember_window(window: &WebviewWindow) {
    let place = window.state::<Place>();
    let maximized = window.is_maximized().unwrap_or(false);
    let state = if maximized {
        match storage::load_window(&place) {
            Some(old) => WindowState {
                maximized: true,
                ..old
            },
            None => return,
        }
    } else {
        let (Ok(position), Ok(size)) = (window.outer_position(), window.inner_size()) else {
            return;
        };
        if window.is_minimized().unwrap_or(false) {
            return;
        }
        WindowState {
            x: position.x,
            y: position.y,
            width: size.width,
            height: size.height,
            maximized,
        }
    };
    let _ = storage::save_window(&place, &state);
}

fn restore_window(window: &WebviewWindow, place: &Place) {
    let Some(state) = storage::load_window(place) else {
        return;
    };
    let screens: Vec<(i32, i32, u32, u32)> = window
        .available_monitors()
        .unwrap_or_default()
        .iter()
        .map(|m| {
            (
                m.position().x,
                m.position().y,
                m.size().width,
                m.size().height,
            )
        })
        .collect();
    if storage::visible_on(&state, &screens) {
        let _ = window.set_size(PhysicalSize::new(state.width, state.height));
        let _ = window.set_position(PhysicalPosition::new(state.x, state.y));
    }
    if state.maximized {
        let _ = window.maximize();
    }
}

/// Closes the window after the page has dealt with unsaved files.
#[tauri::command]
fn close_window(window: WebviewWindow) {
    remember_window(&window);
    let _ = window.destroy();
}

#[tauri::command]
fn page_ready(app: AppHandle) {
    let ready_ms = STARTED
        .get()
        .map(|t| t.elapsed().as_secs_f64() * 1000.0)
        .unwrap_or(0.0);
    if let Ok(path) = std::env::var("RASF_READY_FILE") {
        let _ = fs::write(path, format!("{{\"readyMs\":{ready_ms:.1}}}\n"));
    }
    if std::env::var("RASF_EXIT_WHEN_READY").as_deref() == Ok("1") {
        app.exit(0);
    }
}

// --- Start -------------------------------------------------------------------

/// The script that runs before the page: optional address parameters, then
/// the desktop host.
fn init_script() -> String {
    let mut script = String::new();
    if let Ok(query) = std::env::var("RASF_START_QUERY") {
        let query = serde_json::to_string(&query).unwrap_or_else(|_| "\"\"".into());
        script.push_str(&format!(
            "history.replaceState(null, '', location.pathname + '?' + {query});\n"
        ));
    }
    script.push_str(INJECT_SCRIPT);
    script
}

fn program_dir() -> Option<PathBuf> {
    std::env::current_exe()
        .ok()?
        .parent()
        .map(Path::to_path_buf)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let _ = STARTED.set(Instant::now());
    let builder = tauri::Builder::default();
    // New versions, only in a build that carries the key.
    let builder = match updates::plugin() {
        Some(plugin) => builder.plugin(plugin),
        None => builder,
    };
    builder
        // First: a second start hands its files to this window and quits.
        .plugin(tauri_plugin_single_instance::init(|app, args, cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
            open_from_outside(app, file_arguments(args, Path::new(&cwd)));
        }))
        .plugin(tauri_plugin_dialog::init())
        .manage(FilesState::default())
        .manage(Opened::default())
        .manage(updates::Pending::default())
        .invoke_handler(tauri::generate_handler![
            pick_file,
            choose_save_path,
            file_info,
            read_file,
            write_file,
            watch_file,
            unwatch_file,
            take_opened_files,
            recent_files,
            open_recent,
            clear_recent,
            save_session,
            load_session,
            load_settings,
            save_settings,
            storage_info,
            save_recovery,
            clear_recovery,
            list_recovery,
            read_recovery,
            keyboard_language,
            system_fonts,
            open_link,
            read_picture,
            close_window,
            page_ready,
            updates::update_check,
            updates::update_install
        ])
        .setup(|app| {
            let user_dir = app.path().app_config_dir()?;
            let place = storage::find_place(program_dir().as_deref(), &user_dir);
            // Before the window: the page may call for its settings at once.
            app.manage(place.clone());
            let mut window = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
                .title("Rasf")
                .inner_size(1100.0, 800.0)
                .min_inner_size(480.0, 360.0)
                .visible(false)
                // "Paste" in the menu of the text reads the clipboard (D-101).
                // Without this the web engine asks the user first, on Windows
                // and Linux; macOS has no such switch.
                .enable_clipboard_access()
                .initialization_script(init_script());
            // Portable mode: the web engine keeps its data beside the program too.
            if let Some(dir) = &place.webview {
                window = window.data_directory(dir.clone());
            }
            // On Windows the page's own strip is the title bar (docs/design.md):
            // no system frame, and the page draws the window
            // buttons. The edges still resize and the shadow stays.
            #[cfg(target_os = "windows")]
            let window = window.decorations(false).shadow(true);
            // On macOS too (D-087): the title bar is hidden and the system's
            // three buttons sit over the left end of the strip, at its middle
            // height (the strip is 46 pixels high). Linux keeps its frame.
            #[cfg(target_os = "macos")]
            let window = window
                .title_bar_style(tauri::TitleBarStyle::Overlay)
                .hidden_title(true)
                .traffic_light_position(tauri::LogicalPosition::new(18.0, 16.0));
            let window = window.build()?;
            restore_window(&window, &place);
            window.show()?;

            let handle = app.handle().clone();
            window.on_window_event(move |event| match event {
                WindowEvent::DragDrop(DragDropEvent::Drop { paths, .. }) => {
                    let files = paths.iter().filter(|p| p.is_file()).cloned().collect();
                    open_from_outside(&handle, files);
                }
                WindowEvent::CloseRequested { .. } => {
                    if let Some(window) = handle.get_webview_window("main") {
                        remember_window(&window);
                    }
                }
                _ => {}
            });

            let cwd = std::env::current_dir().unwrap_or_default();
            open_from_outside(app.handle(), file_arguments(std::env::args(), &cwd));
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while starting the Rasf desktop app")
        .run(|_app, _event| {
            // macOS hands files opened from Finder or dropped on the Dock icon
            // to the running app as an event, not as start arguments.
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Opened { urls } = _event {
                let files = urls
                    .into_iter()
                    .filter_map(|url| url.to_file_path().ok())
                    .filter(|path| path.is_file())
                    .collect();
                open_from_outside(_app, files);
                if let Some(window) = _app.get_webview_window("main") {
                    let _ = window.unminimize();
                    let _ = window.set_focus();
                }
            }
        });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn start_arguments_that_name_files_are_opened() {
        let dir = std::env::temp_dir().join(format!("rasf-args-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join("a.json"), "{}").unwrap();
        let args = ["rasf.exe", "--flag", "a.json", "missing.json"].map(String::from);
        assert_eq!(file_arguments(args, &dir), vec![dir.join("a.json")]);
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn header_text_is_decoded() {
        assert_eq!(
            outside::percent_decode("%D9%85%D9%84%D9%81.json"),
            "ملف.json"
        );
        assert_eq!(outside::percent_decode("a%20b"), "a b");
        assert_eq!(outside::percent_decode("100%"), "100%");
        assert_eq!(outside::percent_decode("%zz"), "%zz");
    }
}
