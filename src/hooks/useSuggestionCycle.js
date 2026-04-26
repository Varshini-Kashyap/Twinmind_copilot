import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_REFRESH_INTERVAL_MS } from "../prompts/defaults";
import { getSuggestions } from "../services/groq";

function createBatchId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `batch-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function useSuggestionCycle({
  transcript = [],
  apiKey,
  promptOverride,
  isRecording = false,
  refreshIntervalMs = DEFAULT_REFRESH_INTERVAL_MS,
}) {
  const [suggestionBatches, setSuggestionBatches] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  // Keep latest values accessible inside callbacks without causing re-renders
  const latestRef = useRef({});
  latestRef.current = { transcript, apiKey, promptOverride, suggestionBatches };

  const isRunningRef = useRef(false);

  const runRefresh = useCallback(async () => {
    const { transcript: t, apiKey: key, promptOverride: prompt, suggestionBatches: batches } = latestRef.current;

    const transcriptText = t.map((c) => c?.text || "").filter(Boolean).join(" ").trim();
    if (!transcriptText || !key) return;

    if (isRunningRef.current) return;

    isRunningRef.current = true;
    setIsLoading(true);
    console.log("[suggestions] fetching for transcript:", transcriptText.slice(0, 80));

    try {
      const previousSuggestions = batches.slice(0, 2).flatMap((b) => b.suggestions || []);
      const suggestions = await getSuggestions(transcriptText, previousSuggestions, key, prompt);

      const recentPreviews = batches
        .slice(0, 3)
        .flatMap((b) => b.suggestions || [])
        .map((s) => s.preview.toLowerCase().split(/\s+/).filter((w) => w.length > 4));

      const dedupedSuggestions = suggestions.filter((s) => {
        const newWords = new Set(s.preview.toLowerCase().split(/\s+/).filter((w) => w.length > 4));
        return !recentPreviews.some((oldWords) => {
          const overlap = oldWords.filter((w) => newWords.has(w)).length;
          return overlap >= 3;
        });
      });

      if (dedupedSuggestions.length === 0) return;

      setSuggestionBatches((prev) => [
        { id: createBatchId(), timestamp: new Date().toISOString(), suggestions: dedupedSuggestions },
        ...prev,
      ]);
    } catch (error) {
      // Errors are surfaced via isLoading state reset; no user-visible error needed here
      void error;
    } finally {
      isRunningRef.current = false;
      setIsLoading(false);
    }
  }, []);

  // Trigger first batch shortly after transcript has content
  const firedFirstRef = useRef(false);
  useEffect(() => {
    if (!isRecording || firedFirstRef.current) return;
    const text = transcript.map((c) => c?.text || "").filter(Boolean).join(" ").trim();
    if (!text || !apiKey) return;

    firedFirstRef.current = true;
    const t = setTimeout(() => runRefresh(), 2000);
    return () => clearTimeout(t);
  }, [transcript, isRecording, apiKey, runRefresh]);

  // Recurring interval
  useEffect(() => {
    if (!isRecording) {
      firedFirstRef.current = false;
      return;
    }

    const id = setInterval(() => runRefresh(), refreshIntervalMs);
    return () => clearInterval(id);
  }, [isRecording, refreshIntervalMs, runRefresh]);

  const triggerRefresh = useCallback(() => runRefresh(), [runRefresh]);

  return { suggestionBatches, isLoading, triggerRefresh };
}
