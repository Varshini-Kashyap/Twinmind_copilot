import { useEffect, useState } from "react";

/**
 * Edits API key and prompt settings.
 *
 * @param {{
 *   isOpen: boolean,
 *   onClose: () => void,
 *   apiKey: string,
 *   onApiKeyChange: (nextApiKey: string) => void,
 *   promptSettings: {
 *     suggestionsPrompt: string,
 *     chatPrompt: string,
 *     contextWords: number | string,
 *     chatContextWords: number | string,
 *     refreshIntervalSeconds: number | string
 *   },
 *   onPromptSettingsChange: (nextPromptSettings: {
 *     suggestionsPrompt: string,
 *     chatPrompt: string,
 *     contextWords: number | string,
 *     chatContextWords: number | string,
 *     refreshIntervalSeconds: number | string
 *   }) => void
 * }} props - Settings modal props.
 * @returns {JSX.Element | null}
 */
export default function SettingsModal({
  isOpen,
  onClose,
  apiKey,
  onApiKeyChange,
  promptSettings,
  onPromptSettingsChange,
}) {
  const [localApiKey, setLocalApiKey] = useState(apiKey || "");
  const [localSettings, setLocalSettings] = useState(promptSettings);
  const [showApiKey, setShowApiKey] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setLocalApiKey(apiKey || "");
      setLocalSettings(promptSettings);
      setShowApiKey(false);
    }
  }, [apiKey, isOpen, promptSettings]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="w-full max-w-2xl rounded-lg bg-white p-5 shadow-xl"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <h3 className="text-lg font-semibold text-slate-900">Settings</h3>

        <div className="mt-4 space-y-3">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Groq API Key</span>
            <div className="flex gap-2">
              <input
                type={showApiKey ? "text" : "password"}
                value={localApiKey}
                onChange={(event) => setLocalApiKey(event.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowApiKey((prev) => !prev)}
                className="rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-700"
              >
                {showApiKey ? "Hide" : "Show"}
              </button>
            </div>
          </label>

          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Suggestions Prompt</span>
            <textarea
              rows={4}
              value={localSettings.suggestionsPrompt}
              onChange={(event) =>
                setLocalSettings((prev) => ({ ...prev, suggestionsPrompt: event.target.value }))
              }
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">Chat Prompt</span>
            <textarea
              rows={4}
              value={localSettings.chatPrompt}
              onChange={(event) =>
                setLocalSettings((prev) => ({ ...prev, chatPrompt: event.target.value }))
              }
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Suggestion Context Words</span>
              <input
                type="number"
                min={50}
                value={localSettings.contextWords}
                onChange={(event) =>
                  setLocalSettings((prev) => ({
                    ...prev,
                    contextWords: event.target.value,
                  }))
                }
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Chat Context Words</span>
              <input
                type="number"
                min={50}
                value={localSettings.chatContextWords}
                onChange={(event) =>
                  setLocalSettings((prev) => ({
                    ...prev,
                    chatContextWords: event.target.value,
                  }))
                }
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Refresh Interval (seconds)</span>
              <input
                type="number"
                min={1}
                value={localSettings.refreshIntervalSeconds}
                onChange={(event) =>
                  setLocalSettings((prev) => ({
                    ...prev,
                    refreshIntervalSeconds: event.target.value,
                  }))
                }
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onApiKeyChange?.(localApiKey);
              onPromptSettingsChange?.({
                ...localSettings,
                contextWords: Number(localSettings.contextWords) || 500,
                chatContextWords: Number(localSettings.chatContextWords) || 1000,
                refreshIntervalSeconds: Number(localSettings.refreshIntervalSeconds) || 30,
              });
              onClose?.();
            }}
            className="rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-white"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
