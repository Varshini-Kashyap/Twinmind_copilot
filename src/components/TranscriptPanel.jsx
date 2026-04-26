import { useEffect, useRef } from "react";

/**
 * Displays live transcript chunks and recording controls.
 *
 * @param {{
 *  transcript: Array<{ text: string, timestamp: string }>,
 *  isRecording: boolean,
 *  isTranscribing: boolean,
 *  onStart: () => void,
 *  onStop: () => void,
 *  onManualRefresh: () => void
 * }} props - Transcript panel props.
 * @returns {JSX.Element}
 */
export default function TranscriptPanel({
  transcript = [],
  isRecording = false,
  isTranscribing = false,
  onStart,
  onStop,
  onManualRefresh,
}) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  return (
    <aside className="flex h-full flex-col bg-gray-900 text-white">
      <div className="border-b border-gray-800 px-4 py-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-300">Transcript</h2>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {transcript.length === 0 ? (
          <p className="text-sm text-gray-400">Transcript will appear once recording begins.</p>
        ) : (
          transcript.map((chunk, index) => (
            <article key={`${chunk.timestamp || "no-time"}-${index}`} className="rounded-md bg-gray-800 p-3">
              <time className="mb-1 block text-xs text-gray-400">{chunk.timestamp || "Now"}</time>
              <p className="text-sm leading-relaxed text-gray-100">{chunk.text || ""}</p>
            </article>
          ))
        )}
        {isTranscribing && (
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <span className="h-2 w-2 animate-pulse rounded-full bg-sky-400" />
            <span>Transcribing...</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-gray-800 px-4 py-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={isRecording ? onStop : onStart}
            className={`relative flex h-14 w-14 items-center justify-center rounded-full transition ${
              isRecording
                ? "bg-red-500 text-white shadow-lg shadow-red-500/40"
                : "bg-gray-700 text-gray-100 hover:bg-gray-600"
            }`}
            aria-label={isRecording ? "Stop recording" : "Start recording"}
          >
            {isRecording && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-50" />
            )}
            <span className="relative text-xl">{isRecording ? "■" : "🎤"}</span>
          </button>

          <button
            type="button"
            onClick={onManualRefresh}
            disabled={!isRecording}
            className="rounded-md border border-gray-700 px-4 py-2 text-sm font-medium text-gray-200 transition enabled:hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Refresh
          </button>
        </div>
      </div>
    </aside>
  );
}
