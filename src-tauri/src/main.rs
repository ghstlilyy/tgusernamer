#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::time::Duration;
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

#[derive(serde::Serialize)]
struct Page {
    status: u16,
    data: String,
}

fn endpoint(source: &str, name: &str) -> Result<String, String> {
    if !(4..=32).contains(&name.len())
        || !name.as_bytes()[0].is_ascii_lowercase()
        || !name.bytes().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == b'_')
    {
        return Err("Invalid username".into());
    }
    match source {
        "fragment" => Ok(format!("https://fragment.com/?query={name}")),
        "telegram" => Ok(format!("https://t.me/{name}")),
        _ => Err("Invalid service".into()),
    }
}

#[tauri::command]
async fn request(
    client: tauri::State<'_, reqwest::Client>,
    source: String,
    name: String,
) -> Result<Page, String> {
    let mut res = client
        .get(endpoint(&source, &name)?)
        .header("Accept-Language", "en-US,en;q=0.8")
        .send().await.map_err(|e| e.to_string())?;
    let status = res.status().as_u16();
    let mut bytes = Vec::new();
    if status == 200 {
        while let Some(chunk) = res.chunk().await.map_err(|e| e.to_string())? {
            if bytes.len() + chunk.len() > 2_000_000 {
                return Err("Response too large".into());
            }
            bytes.extend_from_slice(&chunk);
        }
    }
    Ok(Page {status, data: String::from_utf8(bytes).map_err(|e| e.to_string())?})
}

#[tauri::command]
fn open_fragment(app: tauri::AppHandle, name: String) -> Result<(), String> {
    app.opener().open_url(endpoint("fragment", &name)?, None::<&str>)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn copy_names(app: tauri::AppHandle, text: String) -> Result<(), String> {
    app.clipboard().write_text(text).map_err(|e| e.to_string())
}

#[tauri::command]
async fn save_csv(app: tauri::AppHandle, data: String) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let path = app.dialog().file().set_file_name("tgusernamer.csv")
            .add_filter("CSV", &["csv"]).blocking_save_file();
        let Some(file) = path else { return Ok(false); };
        let path = file.into_path().map_err(|e| e.to_string())?;
        std::fs::write(path, data).map_err(|e| e.to_string())?;
        Ok(true)
    }).await.map_err(|e| e.to_string())?
}

fn main() {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(14))
        .redirect(reqwest::redirect::Policy::none())
        .pool_max_idle_per_host(1)
        .build().expect("HTTP client");
    tauri::Builder::default()
        .manage(client)
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![request, open_fragment, copy_names, save_csv])
        .run(tauri::generate_context!())
        .expect("tgusernamer");
}
