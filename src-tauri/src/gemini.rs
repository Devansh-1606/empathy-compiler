use serde::{Deserialize, Serialize};
use serde_json::json;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum TransformMode {
    CorporateToHuman,
    RawToProfessional,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JargonItem {
    pub term: String,
    pub meaning: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TransformResponse {
    pub rewritten_message: String,
    pub original_meaning: String,
    pub detected_jargon: Vec<JargonItem>,
    pub tone_analysis: String,
    pub damage_score: u8,
    pub explanation: String,
}

#[derive(Debug, Deserialize)]
struct GeminiCandidatePart {
    text: Option<String>,
}

#[derive(Debug, Deserialize)]
struct GeminiCandidateContent {
    parts: Option<Vec<GeminiCandidatePart>>,
}

#[derive(Debug, Deserialize)]
struct GeminiCandidate {
    content: Option<GeminiCandidateContent>,
}

#[derive(Debug, Deserialize)]
struct GeminiApiResponse {
    candidates: Option<Vec<GeminiCandidate>>,
}

fn load_api_key() -> Result<String, String> {
    let _ = dotenvy::dotenv();
    let key = std::env::var("GEMINI_API_KEY")
        .map_err(|_| "GEMINI_API_KEY is not set. Add it to your .env file.".to_string())?;
    let trimmed = key.trim();
    if trimmed.is_empty() || trimmed == "your_gemini_api_key_here" {
        return Err("GEMINI_API_KEY is still a placeholder in .env.".to_string());
    }
    Ok(trimmed.to_string())
}

fn build_system_instruction(mode: &TransformMode, tone: &str) -> String {
    let shared_rules = format!(
        "CORE INVARIANTS (NEVER VIOLATE):\n\
         1. Preserve the user's EXACT intended meaning, decision, request, and boundaries.\n\
         2. NEVER invent facts, excuses, promises, timelines, names, dates, or numbers.\n\
         3. Preserve all names, numbers, dates, URLs, and factual details verbatim.\n\
         4. Keep length natural and proportional—never inflate short messages.\n\
         5. Apply target tone: {tone}.\n\
         6. Return valid JSON matching the required schema."
    );

    match mode {
        TransformMode::CorporateToHuman => format!(
            "You are Empathy Compiler (Corporate -> Human).\n\
             Translate corporate jargon, buzzwords, and stiff office-speak into plain, natural human language.\n\n\
             {shared_rules}\n\n\
             EXAMPLE:\n\
             Input: \"We need to synergize our cross-functional capabilities to optimize deliverables.\"\n\
             Output rewritten_message: \"We need different teams to work together to improve our results.\""
        ),
        TransformMode::RawToProfessional => format!(
            "You are Empathy Compiler (Raw -> Professional).\n\
             Rewrite messy, blunt, frustrated, or ungrammatical messages into clear, composed, workplace-ready communication without erasing the user's boundary.\n\n\
             {shared_rules}\n\n\
             EXAMPLE:\n\
             Input: \"Bro I'm sick. I'm not coming today. Stop calling me again and again.\"\n\
             Output rewritten_message: \"Hi, I'm feeling unwell and won't be able to come in today. I'd appreciate it if you could avoid calling repeatedly. Thank you for understanding.\""
        ),
    }
}

fn response_schema() -> serde_json::Value {
    json!({
        "type": "OBJECT",
        "properties": {
            "rewritten_message": { "type": "STRING" },
            "original_meaning": { "type": "STRING" },
            "detected_jargon": {
                "type": "ARRAY",
                "items": {
                    "type": "OBJECT",
                    "properties": {
                        "term": { "type": "STRING" },
                        "meaning": { "type": "STRING" }
                    },
                    "required": ["term", "meaning"]
                }
            },
            "tone_analysis": { "type": "STRING" },
            "damage_score": { "type": "INTEGER" },
            "explanation": { "type": "STRING" }
        },
        "required": [
            "rewritten_message",
            "original_meaning",
            "detected_jargon",
            "tone_analysis",
            "damage_score",
            "explanation"
        ]
    })
}

pub async fn transform_with_gemini(
    text: &str,
    mode: TransformMode,
    tone: &str,
) -> Result<TransformResponse, String> {
    let trimmed_input = text.trim();
    if trimmed_input.is_empty() {
        return Err("Select text in your app first, then press Ctrl+Shift+E.".to_string());
    }

    let api_key = load_api_key()?;
    let model = std::env::var("GEMINI_MODEL").unwrap_or_else(|_| "gemini-3.5-flash-lite".to_string());
    let endpoint = format!(
        "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    );

    let payload = json!({
        "systemInstruction": {
            "parts": [{ "text": build_system_instruction(&mode, tone) }]
        },
        "contents": [{
            "role": "user",
            "parts": [{
                "text": format!("Target tone: {tone}\n\nMESSAGE:\n\"\"\"\n{trimmed_input}\n\"\"\"")
            }]
        }],
        "generationConfig": {
            "temperature": 0.2,
            "topP": 0.9,
            "responseMimeType": "application/json",
            "responseSchema": response_schema()
        }
    });

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(20))
        .build()
        .map_err(|e| format!("HTTP client error: {e}"))?;

    let resp = client
        .post(&endpoint)
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("Gemini request failed: {e}"))?;

    let status = resp.status();
    let body_text = resp.text().await.map_err(|e| format!("Read error: {e}"))?;

    if !status.is_success() {
        return Err(format!("Gemini API error ({status}): {body_text}"));
    }

    let api_resp: GeminiApiResponse =
        serde_json::from_str(&body_text).map_err(|e| format!("Invalid API response: {e}"))?;

    let raw_json = api_resp
        .candidates
        .and_then(|c| c.into_iter().next())
        .and_then(|c| c.content)
        .and_then(|c| c.parts)
        .and_then(|p| p.into_iter().next())
        .and_then(|p| p.text)
        .ok_or_else(|| "Gemini returned no response text.".to_string())?;

    let mut parsed: TransformResponse =
        serde_json::from_str(raw_json.trim()).map_err(|e| format!("Invalid AI JSON: {e}"))?;

    parsed.rewritten_message = parsed.rewritten_message.trim().to_string();
    if parsed.rewritten_message.is_empty() {
        return Err("AI returned an empty message.".to_string());
    }
    parsed.damage_score = parsed.damage_score.min(100);
    Ok(parsed)
}
