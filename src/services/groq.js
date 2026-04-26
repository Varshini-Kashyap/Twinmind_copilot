import { CHAT_PROMPT, DEFAULT_CHAT_CONTEXT_WORDS, SUGGESTION_PROMPT } from "../prompts/defaults";

const GROQ_AUDIO_ENDPOINT = "https://api.groq.com/openai/v1/audio/transcriptions";
const GROQ_CHAT_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const CHAT_MODEL = "openai/gpt-oss-120b";
const SUGGESTION_TYPES = new Set([
  "question",
  "fact-check",
  "talking-point",
  "clarification",
  "answer",
  "standby",
]);

function requireApiKey(apiKey) {
  if (!apiKey) {
    throw new Error("Missing Groq API key.");
  }
}

function tailWords(text, count) {
  const words = String(text || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return words.slice(-count).join(" ");
}

function safeUuid() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeSuggestion(item) {
  const type = SUGGESTION_TYPES.has(item?.type) ? item.type : "clarification";
  const previewRaw = String(item?.preview || "").trim();
  const detail = String(item?.detail || "").trim();

  return {
    id: typeof item?.id === "string" && item.id.trim() ? item.id : safeUuid(),
    type,
    preview: previewRaw.slice(0, 200),
    detail,
  };
}

function parseSuggestionsJson(text) {
  // Strip markdown code fences if present
  let cleaned = text.replace(/```[a-z]*\n?/gi, "").trim();
  // Extract JSON array if there's surrounding prose
  const arrayMatch = cleaned.match(/(\[\s*\{[\s\S]*\}\s*\])/);
  if (arrayMatch) cleaned = arrayMatch[1];
  // Handle wrapped object {"suggestions": [...]}
  let parsed = JSON.parse(cleaned);
  const arr = Array.isArray(parsed) ? parsed : (parsed?.suggestions ?? parsed?.items ?? []);
  if (!Array.isArray(arr) || arr.length === 0) {
    throw new Error("No suggestions array found in response.");
  }
  return arr.slice(0, 3).map(normalizeSuggestion);
}

function toApiMessages(messages) {
  if (!Array.isArray(messages)) {
    return [];
  }
  return messages
    .map((message) => ({
      role: message?.role,
      content: String(message?.content || ""),
    }))
    .filter(
      (message) =>
        (message.role === "user" || message.role === "assistant" || message.role === "system") &&
        message.content.length > 0,
    );
}

/**
 * POSTs audio to Groq transcription endpoint.
 *
 * @param {Blob} audioBlob - Recorded audio blob.
 * @param {string} apiKey - Groq API key.
 * @returns {Promise<string>} Transcript text.
 */
export async function transcribeAudio(audioBlob, apiKey) {
  requireApiKey(apiKey);

  const formData = new FormData();
  formData.append("file", audioBlob, "audio.webm");
  formData.append("model", "whisper-large-v3");

  const response = await fetch(GROQ_AUDIO_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });

  if (!response.ok) {
    throw new Error(`Transcription failed: ${response.status} ${response.statusText}`);
  }

  const payload = await response.json();
  return payload?.text || "";
}

/**
 * Requests suggestion cards from Groq and parses strict JSON output.
 *
 * @param {string} transcriptText - Full transcript text.
 * @param {Array<unknown>} previousSuggestions - Previously generated suggestions.
 * @param {string} apiKey - Groq API key.
 * @param {string} [promptOverride] - Optional custom system prompt.
 * @returns {Promise<Array<{id:string,type:string,preview:string,detail:string}>>}
 */
export async function getSuggestions(
  transcriptText,
  rawPreviousSuggestions,
  apiKey,
  promptOverride,
) {
  requireApiKey(apiKey);

  const previousSuggestions = Array.isArray(rawPreviousSuggestions) ? rawPreviousSuggestions : [];
  const previousPreviews = previousSuggestions
    .slice(-6)
    .map((s) => s.preview)
    .filter(Boolean)
    .join("\n") || "None";
  const transcriptTail = transcriptText.split(" ").slice(-300).join(" ") || "[empty transcript]";

  const systemPrompt = (promptOverride || SUGGESTION_PROMPT)
    .replace("{transcript}", transcriptTail)
    .replace("{previous}", previousPreviews);

  async function requestSuggestions() {
    const response = await fetch(GROQ_CHAT_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: CHAT_MODEL,
        temperature: 0.4,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: "Generate 3 suggestions now." },
        ],
      }),
    });

    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      throw new Error(`${response.status} ${response.statusText}: ${JSON.stringify(errBody)}`);
    }

    const payload = await response.json();
    return payload?.choices?.[0]?.message?.content || "";
  }

  try {
    const content = await requestSuggestions();
    return parseSuggestionsJson(content);
  } catch (error) {
    throw new Error(`Suggestions failed: ${error?.message || String(error)}`);
  }
}

/**
 * Streams a chat completion from Groq and forwards incremental tokens.
 *
 * @param {string} userMessage - New user input.
 * @param {string} transcriptText - Transcript corpus.
 * @param {Array<{role:string,content:string}>} chatHistory - Prior chat turns.
 * @param {string} apiKey - Groq API key.
 * @param {string} [promptOverride] - Optional custom system prompt.
 * @param {(chunk: string) => void} [onToken] - Token callback for streamed chunks.
 * @returns {Promise<string>} Full response text.
 */
export async function getChatResponse(
  userMessage,
  transcriptText,
  chatHistory,
  apiKey,
  promptOverride,
  onToken,
) {
  requireApiKey(apiKey);

  const transcriptContext = tailWords(transcriptText, DEFAULT_CHAT_CONTEXT_WORDS);
  const systemPrompt = (promptOverride || CHAT_PROMPT).replace(
    "{transcript}",
    transcriptContext || "[empty transcript]",
  );

  try {
    const response = await fetch(GROQ_CHAT_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: CHAT_MODEL,
        stream: true,
        messages: [
          { role: "system", content: systemPrompt },
          ...toApiMessages(chatHistory),
          { role: "user", content: String(userMessage || "") },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`${response.status} ${response.statusText}`);
    }

    if (!response.body) {
      throw new Error("No response stream available.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullText = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) {
          continue;
        }

        const data = trimmed.slice(5).trim();
        if (data === "[DONE]") {
          continue;
        }

        try {
          const parsed = JSON.parse(data);
          const chunk = parsed?.choices?.[0]?.delta?.content || "";
          if (chunk) {
            fullText += chunk;
            if (typeof onToken === "function") {
              onToken(chunk);
            }
          }
        } catch (_parseError) {
          // Ignore partial/non-JSON lines and continue streaming.
        }
      }
    }

    return fullText;
  } catch (error) {
    throw new Error(`Chat failed: ${error?.message || String(error)}`);
  }
}

const groqService = {
  transcribeAudio,
  getSuggestions,
  getChatResponse,
};

export default groqService;
