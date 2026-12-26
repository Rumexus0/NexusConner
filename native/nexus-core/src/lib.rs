use aho_corasick::{AhoCorasickBuilder, MatchKind};
use gif::{Encoder, Frame, Repeat};
use napi::bindgen_prelude::*;
use napi_derive::napi;
use std::collections::HashSet;

#[napi(object)]
pub struct ScanResult {
    pub matched: bool,
    pub matched_words: Vec<String>,
    pub has_link: bool,
    pub has_invite: bool,
    pub caps_ratio: f64,
    pub is_spam_caps: bool,
    pub repeated_chars: bool,
    pub score: u32,
}

/// Encode raw RGBA frames into an animated GIF89a buffer in pure Rust.
/// `delay_cs` is per-frame delay in centiseconds (1 cs = 10 ms).
#[napi]
pub fn encode_gif(
    width: u32,
    height: u32,
    delay_cs: Vec<u32>,
    frames_rgba: Vec<Buffer>,
) -> Result<Buffer> {
    if width == 0 || height == 0 || width > u16::MAX as u32 || height > u16::MAX as u32 {
        return Err(Error::from_reason("Invalid GIF dimensions"));
    }
    if frames_rgba.is_empty() {
        return Err(Error::from_reason("No frames provided"));
    }

    let expected_len = (width as usize)
        .checked_mul(height as usize)
        .and_then(|v| v.checked_mul(4))
        .ok_or_else(|| Error::from_reason("Frame size overflow"))?;

    let w = width as u16;
    let h = height as u16;

    let mut out = Vec::with_capacity(frames_rgba.len() * 24_000);
    {
        let mut encoder = Encoder::new(&mut out, w, h, &[])
            .map_err(|e| Error::from_reason(format!("GIF encoder init failed: {e}")))?;
        encoder
            .set_repeat(Repeat::Infinite)
            .map_err(|e| Error::from_reason(format!("GIF repeat failed: {e}")))?;

        for (idx, buf) in frames_rgba.iter().enumerate() {
            if buf.len() != expected_len {
                return Err(Error::from_reason(format!(
                    "Frame {idx} length mismatch: expected {expected_len}, got {}",
                    buf.len()
                )));
            }
            let mut pixels = buf.to_vec();
            // speed=15 balances crisp NeuQuant colors with high speed
            let mut frame = Frame::from_rgba_speed(w, h, &mut pixels, 15);
            let delay = delay_cs.get(idx).copied().unwrap_or(10).min(u16::MAX as u32) as u16;
            frame.delay = delay;
            encoder
                .write_frame(&frame)
                .map_err(|e| Error::from_reason(format!("GIF frame {idx} failed: {e}")))?;
        }
    }

    Ok(Buffer::from(out))
}

/// High-speed message scanner powered by Aho-Corasick for profanity, invites, links, caps, and spam.
#[napi]
pub fn scan_message(
    text: String,
    blocked_words: Vec<String>,
    check_links: Option<bool>,
    check_caps: Option<bool>,
) -> ScanResult {
    let lower = text.to_lowercase();
    let do_links = check_links.unwrap_or(true);
    let do_caps = check_caps.unwrap_or(true);

    // 1. Multi-pattern word matching (Aho-Corasick)
    let mut matched_set: HashSet<String> = HashSet::new();
    let clean_patterns: Vec<String> = blocked_words
        .into_iter()
        .map(|w| w.trim().to_lowercase())
        .filter(|w| !w.is_empty())
        .collect();

    if !clean_patterns.is_empty() {
        if let Ok(ac) = AhoCorasickBuilder::new()
            .ascii_case_insensitive(true)
            .match_kind(MatchKind::LeftmostFirst)
            .build(&clean_patterns)
        {
            for mat in ac.find_iter(&lower) {
                matched_set.insert(clean_patterns[mat.pattern().as_usize()].clone());
            }
        }
    }

    let matched_words: Vec<String> = matched_set.into_iter().collect();
    let matched = !matched_words.is_empty();

    // 2. Link & Discord invite detection
    let has_invite = do_links
        && (lower.contains("discord.gg/")
            || lower.contains("discord.com/invite/")
            || lower.contains("discordapp.com/invite/")
            || lower.contains("dsc.gg/"));

    let has_link = do_links
        && (has_invite
            || lower.contains("http://")
            || lower.contains("https://")
            || lower.contains("www."));

    // 3. Caps ratio
    let mut alpha_count = 0usize;
    let mut upper_count = 0usize;
    for ch in text.chars() {
        if ch.is_alphabetic() {
            alpha_count += 1;
            if ch.is_uppercase() {
                upper_count += 1;
            }
        }
    }
    let caps_ratio = if alpha_count > 0 {
        upper_count as f64 / alpha_count as f64
    } else {
        0.0
    };
    let is_spam_caps = do_caps && alpha_count >= 10 && caps_ratio >= 0.75;

    // 4. Repeated character flood (5+ identical consecutive chars)
    let mut repeated_chars = false;
    let mut prev: Option<char> = None;
    let mut run = 0usize;
    for ch in lower.chars() {
        if Some(ch) == prev && !ch.is_whitespace() {
            run += 1;
            if run >= 5 {
                repeated_chars = true;
                break;
            }
        } else {
            prev = Some(ch);
            run = 1;
        }
    }

    let mut score: u32 = 0;
    if matched {
        score += 40 + (matched_words.len() as u32).saturating_sub(1) * 15;
    }
    if has_invite {
        score += 50;
    } else if has_link {
        score += 20;
    }
    if is_spam_caps {
        score += 20;
    }
    if repeated_chars {
        score += 15;
    }

    ScanResult {
        matched,
        matched_words,
        has_link,
        has_invite,
        caps_ratio,
        is_spam_caps,
        repeated_chars,
        score: score.min(100),
    }
}

#[napi]
pub fn core_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}
