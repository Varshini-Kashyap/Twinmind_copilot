import { useEffect, useMemo, useRef, useState } from "react";

function renderBoldText(content) {
  const parts = String(content || "").split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    const isBold = part.startsWith("**") && part.endsWith("**") && part.length > 4;
    if (isBold) {
      return <strong key={`bold-${index}`}>{part.slice(2, -2)}</strong>;
    }
    return <span key={`text-${index}`}>{part}</span>;
  });
}

function formatTimestamp(timestamp) {
  if (!timestamp) {
    return "";
  }
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/**
 * Renders chat history and composer for live copilot interactions.
 *
 * @param {{
 *   chatHistory: Array<{ role: "user" | "assistant", content: string, timestamp: string }>,
 *   isStreaming: boolean,
 *   onSendMessage: (message: string) => Promise<void> | void
 * }} props - Chat panel props.
 * @returns {JSX.Element}
 */
export default function ChatPanel({ chatHistory = [], isStreaming = false, onSendMessage }) {
  const [draft, setDraft] = useState("");
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  const lastAssistantIndex = useMemo(() => {
    for (let i = chatHistory.length - 1; i >= 0; i -= 1) {
      if (chatHistory[i].role === "assistant") {
        return i;
      }
    }
    return -1;
  }, [chatHistory]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory, isStreaming]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) {
      return;
    }
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 96)}px`;
  }, [draft]);

  const handleSend = async () => {
    const message = draft.trim();
    if (!message || isStreaming) {
      return;
    }
    await onSendMessage?.(message);
    setDraft("");
  };

  return (
    <section className="flex h-full flex-col bg-slate-100">
      <div className="border-b border-slate-200 px-4 py-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-700">Copilot Chat</h2>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {chatHistory.map((message, index) => {
          const isUser = message.role === "user";
          const showCursor = isStreaming && !isUser && index === lastAssistantIndex;

          return (
            <div key={`${message.timestamp || "msg"}-${index}`} className={isUser ? "text-right" : "text-left"}>
              <div
                className={`inline-block max-w-[85%] rounded-2xl px-4 py-2 text-sm ${
                  isUser ? "bg-slate-800 text-white" : "bg-slate-200 text-slate-900"
                }`}
              >
                <p className="whitespace-pre-wrap leading-relaxed">
                  {isUser ? message.content : renderBoldText(message.content)}
                  {showCursor && <span className="ml-1 inline-block animate-pulse">|</span>}
                </p>
              </div>
              <p className="mt-1 text-xs text-slate-500">{formatTimestamp(message.timestamp)}</p>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      <div className="border-t border-slate-200 p-3">
        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            rows={1}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                handleSend().catch(() => {
                  // Error handling is managed by the parent callback.
                });
              }
            }}
            disabled={isStreaming}
            placeholder="Ask TwinMind..."
            className="max-h-24 min-h-[40px] flex-1 resize-none rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-0 focus:border-slate-400"
          />
          <button
            type="button"
            onClick={() => {
              handleSend().catch(() => {
                // Error handling is managed by the parent callback.
              });
            }}
            disabled={isStreaming || !draft.trim()}
            className="rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Send
          </button>
        </div>
      </div>
    </section>
  );
}
