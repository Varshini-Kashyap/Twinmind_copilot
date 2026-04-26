import { useEffect, useRef } from "react";
import SuggestionCard from "./SuggestionCard";

function formatBatchTimestamp(timestamp) {
  if (!timestamp) {
    return "Now";
  }
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return "Now";
  }
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/**
 * Renders live suggestion batches in newest-first order.
 *
 * @param {{
 *   suggestionBatches: Array<{ id: string, timestamp: string, suggestions: Array<{
 *     id: string, type: string, preview: string, detail: string
 *   }> }>,
 *   isLoading: boolean,
 *   onSuggestionClick: (suggestion: { id: string, type: string, preview: string, detail: string }) => void
 * }} props - Suggestions panel props.
 * @returns {JSX.Element}
 */
export default function SuggestionsPanel({
  suggestionBatches = [],
  isLoading = false,
  onSuggestionClick,
}) {
  const scrollContainerRef = useRef(null);
  const previousCountRef = useRef(suggestionBatches.length);

  useEffect(() => {
    if (suggestionBatches.length > previousCountRef.current && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    }
    previousCountRef.current = suggestionBatches.length;
  }, [suggestionBatches]);

  return (
    <section className="flex h-full flex-col bg-slate-50">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-700">Live Suggestions</h2>
        {isLoading && (
          <span
            className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600"
            aria-label="Loading suggestions"
          />
        )}
      </div>

      <div ref={scrollContainerRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {suggestionBatches.length === 0 ? (
          <p className="text-sm text-slate-500">Suggestions will appear once recording starts</p>
        ) : (
          suggestionBatches.map((batch) => (
            <div key={batch.id} className="space-y-2">
              <p className="text-xs font-medium text-slate-500">{formatBatchTimestamp(batch.timestamp)}</p>
              <div className="flex flex-col gap-3">
                {(batch.suggestions || []).filter((s) => s.type !== "standby").map((suggestion) => (
                  <SuggestionCard
                    key={suggestion.id}
                    suggestion={suggestion}
                    onClick={onSuggestionClick}
                  />
                ))}
                {(batch.suggestions || []).some((s) => s.type === "standby") && (
                  <p className="text-xs text-slate-400 italic px-1">Listening for more context...</p>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
