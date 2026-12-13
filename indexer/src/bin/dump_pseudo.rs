//! Dump every FSM of a game to pseudocode text files (one per unique FSM).
//!
//! Reads the latest version's index from the content-addressed store produced by the
//! indexer (`just index` + `just unpack-data`) in `static/data/<slug>/` and renders each model with
//! [`playmakerfsm::pseudo`]. Identical FSMs (same content hash) collapse to one
//! file. Filenames start with the FSM name; if that collides, game-object path
//! components are appended until unique, then the scene name.
//!
//! Usage: `cargo run --release --bin dump-pseudo -- [slug]...` (default: all games in config)

use std::collections::{BTreeMap, HashMap};
use std::path::Path;

use anyhow::{Context as _, Result};
use playmakerfsm::model::FsmModel;
use playmakerfsm::pseudo;
use serde::Deserialize;

#[derive(Deserialize)]
struct Config {
    games: Vec<GameConfig>,
}

#[derive(Deserialize)]
struct GameConfig {
    slug: String,
}

#[derive(Deserialize, Clone)]
struct Entry {
    file: String,
    name: String,
    game_object: String,
    hash: String,
}

fn sanitize(s: &str) -> String {
    s.chars()
        .map(|c| match c {
            '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => '_',
            _ => c,
        })
        .collect()
}

/// Build a unique filename for each unique hash.
///
/// Starts with the FSM name; if that collides, appends game-object path components
/// (deepest first) until unique; if still not unique, appends the scene name.
/// Last resort: `:N` ordinal.
fn build_filenames(hashes: &[(String, String, String)]) -> Vec<String> {
    // (hash, game_object, scene) per entry. game_object components reversed (deepest first).
    let go_parts: Vec<Vec<&str>> = hashes
        .iter()
        .map(|(_, go, _)| go.split('/').filter(|s| !s.is_empty()).rev().collect())
        .collect();
    let max_go = go_parts.iter().map(|p| p.len()).max().unwrap_or(0);

    // candidate at level L: name + first L go components (deepest first), then + scene at L > max_go
    let candidate = |i: usize, level: usize| -> String {
        let name = &hashes[i].0;
        if level == 0 {
            return name.clone();
        }
        let parts = &go_parts[i];
        let go_level = level.min(max_go);
        let mut bits = vec![name.as_str()];
        for j in 0..go_level {
            if j < parts.len() {
                bits.push(parts[j]);
            }
        }
        if level > max_go {
            bits.push(&hashes[i].2); // scene
        }
        bits.join("_")
    };

    let mut assigned: Vec<Option<String>> = vec![None; hashes.len()];
    let mut pending: Vec<usize> = (0..hashes.len()).collect();
    let max_level = max_go + 2; // go components + scene + ordinal fallback

    for level in 0..=max_level {
        if pending.is_empty() {
            break;
        }
        // Group pending by candidate at this level
        let mut groups: BTreeMap<String, Vec<usize>> = BTreeMap::new();
        for &i in &pending {
            groups.entry(candidate(i, level)).or_default().push(i);
        }
        let mut still_pending = Vec::new();
        for (cand, indices) in groups {
            if indices.len() == 1 {
                assigned[indices[0]] = Some(cand.clone());
            } else if level == max_level {
                // Last resort: ordinal suffix
                for (ord, &i) in indices.iter().enumerate() {
                    assigned[i] = Some(if ord == 0 {
                        cand.clone()
                    } else {
                        format!("{cand}:{ord}")
                    });
                }
            } else {
                still_pending.extend(indices);
            }
        }
        pending = still_pending;
    }

    assigned
        .into_iter()
        .map(|s| sanitize(&s.unwrap_or_default()))
        .collect()
}

fn dump_game(slug: &str, data_dir: &Path, out_dir: &Path) -> Result<usize> {
    let versions: Vec<String> = serde_json::from_str(
        &std::fs::read_to_string(data_dir.join("versions.json"))
            .with_context(|| format!("versions.json for {slug}"))?,
    )?;
    let latest = versions
        .last()
        .with_context(|| format!("{slug}: versions.json is empty"))?;
    let version_dir = data_dir.join(latest);

    // index.json is the compact columnar format: a shared file table + one tuple per FSM.
    #[derive(Deserialize)]
    struct Compact {
        f: Vec<String>,
        e: Vec<(usize, String, String, String, Option<String>)>,
    }
    let compact: Compact = serde_json::from_str(
        &std::fs::read_to_string(version_dir.join("index.json"))
            .with_context(|| format!("index.json for {slug}"))?,
    )?;
    let index: Vec<Entry> = compact
        .e
        .into_iter()
        .map(|(fi, name, game_object, hash, _)| Entry {
            file: compact.f[fi].clone(),
            name,
            game_object,
            hash,
        })
        .collect();

    // scene names (file → scene_name)
    let scenes: HashMap<String, String> = serde_json::from_str(
        &std::fs::read_to_string(version_dir.join("scenes.json"))
            .with_context(|| format!("scenes.json for {slug}"))?,
    )?;

    // Dedup by hash — identical FSMs collapse to one file.
    let mut by_hash: BTreeMap<String, Vec<&Entry>> = BTreeMap::new();
    for e in &index {
        by_hash.entry(e.hash.clone()).or_default().push(e);
    }

    // Build (name, game_object, scene) per unique hash, sorted by name for stable output.
    let mut hashes: Vec<(String, String, String, String)> = by_hash
        .iter()
        .map(|(hash, entries)| {
            let e = entries[0];
            let scene = scenes
                .get(&e.file)
                .cloned()
                .unwrap_or_else(|| e.file.clone());
            (e.name.clone(), e.game_object.clone(), scene, hash.clone())
        })
        .collect();
    hashes.sort_by(|a, b| a.0.cmp(&b.0).then(a.1.cmp(&b.1)));

    let names: Vec<(String, String, String)> = hashes
        .iter()
        .map(|(name, go, scene, _)| (name.clone(), go.clone(), scene.clone()))
        .collect();
    let filenames = build_filenames(&names);

    let out_game_dir = out_dir.join(slug);
    std::fs::create_dir_all(&out_game_dir)?;

    let content_dir = data_dir.join("content");
    let mut written = 0usize;

    for (i, (name, _go, _scene, hash)) in hashes.iter().enumerate() {
        let json = std::fs::read(content_dir.join(format!("{hash}.json")))
            .with_context(|| format!("content/{hash}.json"))?;
        let model: FsmModel = serde_json::from_slice(&json)
            .with_context(|| format!("content/{hash}.json is not an FsmModel"))?;

        let entries = &by_hash[hash];

        let mut header = vec![
            format!("# {name}"),
            format!("# {len} location(s):", len = entries.len()),
        ];
        for e in entries {
            let s = scenes.get(&e.file).map(|s| s.as_str()).unwrap_or(&e.file);
            header.push(match e.game_object.as_str() {
                "" => format!("#   {s} (FsmTemplate)"),
                go => format!("#   {s} / {go}"),
            });
        }
        header.push(String::new());

        let text = format!("{}\n{}", header.join("\n"), pseudo::render(&model));
        let path = out_game_dir.join(format!("{}.txt", filenames[i]));
        std::fs::write(&path, text)?;
        written += 1;
    }

    eprintln!("{slug}: {written} unique FSMs → {}", out_game_dir.display());
    Ok(written)
}

fn main() -> Result<()> {
    let config: Config =
        serde_json::from_str(&std::fs::read_to_string(Path::new("indexer/config.json"))?)?;

    let args: Vec<String> = std::env::args().skip(1).collect();
    let slugs: Vec<&str> = if args.is_empty() {
        config.games.iter().map(|g| g.slug.as_str()).collect()
    } else {
        args.iter().map(|s| s.as_str()).collect()
    };

    let root = Path::new("static/data");
    let out_dir = Path::new("static/pseudocode");

    let mut summary: Vec<(String, usize)> = Vec::new();
    for slug in slugs {
        let data_dir = root.join(slug);
        if !data_dir.exists() {
            eprintln!(
                "{slug}: no data at {} — run `just unpack-data`",
                data_dir.display()
            );
            continue;
        }
        let count = dump_game(slug, &data_dir, out_dir)?;
        summary.push((slug.to_string(), count));
    }

    Ok(())
}
