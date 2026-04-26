import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ChatPanel from "./components/ChatPanel";
import SettingsModal from "./components/SettingsModal";
import SuggestionsPanel from "./components/SuggestionsPanel";
import TranscriptPanel from "./components/TranscriptPanel";
import useAudioRecorder from "./hooks/useAudioRecorder";
import useSuggestionCycle from "./hooks/useSuggestionCycle";
import {
  CHAT_PROMPT,
  DEFAULT_CHAT_CONTEXT_WORDS,
  DEFAULT_REFRESH_INTERVAL_MS,
  DEFAULT_SUGGESTION_CONTEXT_WORDS,
  SUGGESTION_PROMPT,
} from "./prompts/defaults";
import { exportSession } from "./services/export";
import { getChatResponse, transcribeAudio } from "./services/groq";

const SESSION_API_KEY = "twinmind_api_key";

function tailWords(text, count) {
  const words = String(text || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return words.slice(-count).join(" ");
}

export default function App() {
  const [transcript, setTranscript] = useState([]);
  const [chatHistory, setChatHistory] = useState([]);
  const [apiKey, setApiKey] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const transcriptionQueueRef = useRef([]);
  const isProcessingRef = useRef(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [promptSettings, setPromptSettings] = useState({
    suggestionsPrompt: SUGGESTION_PROMPT,
    chatPrompt: CHAT_PROMPT,
    contextWords: DEFAULT_SUGGESTION_CONTEXT_WORDS,
    chatContextWords: DEFAULT_CHAT_CONTEXT_WORDS,
    refreshIntervalSeconds: DEFAULT_REFRESH_INTERVAL_MS / 1000,
  });

  const handleAppError = useCallback((message) => {
    console.error("[TwinMind error]", message);
  }, []);

  const { isRecording, startRecording, stopRecording } = useAudioRecorder({
    onError: handleAppError,
  });

  const transcriptText = useMemo(
    () => transcript.map((entry) => entry?.text || "").filter(Boolean).join(" "),
    [transcript],
  );
  const suggestionScopedTranscript = useMemo(() => {
    const scoped = tailWords(transcriptText, promptSettings.contextWords);
    if (!scoped) {
      return transcript;
    }
    return [{ text: scoped, timestamp: transcript[transcript.length - 1]?.timestamp || "" }];
  }, [promptSettings.contextWords, transcript, transcriptText]);

  const { suggestionBatches, isLoading, triggerRefresh } = useSuggestionCycle({
    transcript: suggestionScopedTranscript,
    apiKey,
    promptOverride: promptSettings.suggestionsPrompt,
    isRecording,
    refreshIntervalMs: promptSettings.refreshIntervalSeconds * 1000,
  });

  useEffect(() => {
    const storedApiKey = sessionStorage.getItem(SESSION_API_KEY);
    if (storedApiKey) {
      setApiKey(storedApiKey);
    }
  }, []);

  useEffect(() => {
    sessionStorage.setItem(SESSION_API_KEY, apiKey);
  }, [apiKey]);

  const apiKeyRef = useRef(apiKey);
  useEffect(() => {
    apiKeyRef.current = apiKey;
  }, [apiKey]);

  const lastWordCountRef = useRef(0);

  const processTranscriptionQueue = useCallback(async () => {
    if (isProcessingRef.current) {
      return;
    }
    isProcessingRef.current = true;
    setIsTranscribing(true);

    while (transcriptionQueueRef.current.length > 0) {
      const { blob, timestamp } = transcriptionQueueRef.current.shift();
      try {
        const fullText = await transcribeAudio(blob, apiKeyRef.current);
        console.log("[transcribe] result:", fullText);
        const trimmed = fullText.trim();
        if (!trimmed) continue;

        const words = trimmed.split(/\s+/).filter(Boolean);
        const newWords = words.slice(lastWordCountRef.current);

        if (newWords.length > 0) {
          lastWordCountRef.current = words.length;
          setTranscript((p) => [...p, { text: newWords.join(" "), timestamp }]);
        }
      } catch (e) {
        console.error("[transcribe] error:", e);
        // Transcription failed for this chunk; continue processing the queue
      }
    }

    isProcessingRef.current = false;
    setIsTranscribing(false);
  }, []);

  const handleAudioChunk = useCallback(
    (blob) => {
      if (!apiKeyRef.current) {
        console.warn("[chunk] no api key");
        return;
      }
      console.log("[chunk] received, size:", blob.size);
      transcriptionQueueRef.current.push({ blob, timestamp: new Date().toISOString() });
      processTranscriptionQueue();
    },
    [processTranscriptionQueue],
  );

  const runChatTurn = useCallback(
    async (userText) => {
      const content = String(userText || "").trim();
      if (!content || isStreaming) {
        return;
      }
      if (!apiKey) {
        handleAppError("Missing Groq API key.");
        return;
      }

      const userMessage = {
        role: "user",
        content,
        timestamp: new Date().toISOString(),
      };
      const assistantPlaceholder = {
        role: "assistant",
        content: "",
        timestamp: new Date().toISOString(),
      };

      const historyForRequest = [...chatHistory, userMessage];
      setChatHistory((prev) => [...prev, userMessage, assistantPlaceholder]);
      setIsStreaming(true);

      try {
        const transcriptContext = tailWords(transcriptText, promptSettings.chatContextWords);
        await getChatResponse(
          content,
          transcriptContext,
          historyForRequest,
          apiKey,
          promptSettings.chatPrompt,
          (chunk) => {
            setChatHistory((prev) => {
              const updated = [...prev];
              updated[updated.length - 1] = {
                ...updated[updated.length - 1],
                content: updated[updated.length - 1].content + chunk,
              };
              return updated;
            });
          },
        );
      } catch (error) {
        handleAppError(error?.message || "Chat request failed.");
      } finally {
        setIsStreaming(false);
      }
    },
    [
      apiKey,
      chatHistory,
      handleAppError,
      isStreaming,
      promptSettings.chatContextWords,
      promptSettings.chatPrompt,
      transcriptText,
    ],
  );

  const handleSuggestionClick = useCallback(
    async (suggestion) => {
      await runChatTurn(suggestion?.preview || "");
    },
    [runChatTurn],
  );

  const handleSendMessage = useCallback(
    async (text) => {
      await runChatTurn(text);
    },
    [runChatTurn],
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900">
      <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4">
        <h1 className="text-lg font-semibold">TwinMind Copilot</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportSession(transcript, suggestionBatches, chatHistory)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 transition hover:bg-slate-100"
          >
            Export
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open settings"
            className="rounded-md border border-slate-300 p-2 text-slate-700 transition hover:bg-slate-100"
          >
            ⚙
          </button>
        </div>
      </header>

      <main className="flex flex-1 overflow-hidden">
        <div className="w-full max-w-[28rem] border-r border-slate-800">
          <TranscriptPanel
            transcript={transcript}
            isRecording={isRecording}
            isTranscribing={isTranscribing}
            onStart={() => {
              if (!apiKey.trim()) {
                alert("Please add your Groq API key in Settings before starting recording.");
                return;
              }
              startRecording(handleAudioChunk).catch((error) => {
                handleAppError(error?.message || "Unable to start recorder.");
              });
            }}
            onStop={() => {
              lastWordCountRef.current = 0;
              transcriptionQueueRef.current = [];
              isProcessingRef.current = false;
              stopRecording();
            }}
            onManualRefresh={() => {
              triggerRefresh().catch((error) => {
                handleAppError(error?.message || "Manual suggestion refresh failed.");
              });
            }}
          />
        </div>

        <div className="w-full border-r border-slate-200">
          <SuggestionsPanel
            suggestionBatches={suggestionBatches}
            isLoading={isLoading}
            onSuggestionClick={handleSuggestionClick}
          />
        </div>

        <div className="w-full">
          <ChatPanel
            chatHistory={chatHistory}
            isStreaming={isStreaming}
            onSendMessage={handleSendMessage}
          />
        </div>
      </main>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        apiKey={apiKey}
        onApiKeyChange={setApiKey}
        promptSettings={promptSettings}
        onPromptSettingsChange={setPromptSettings}
      />
    </div>
  );
}
