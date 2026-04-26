/**
 * Exports transcript text as placeholder markdown content.
 *
 * @param {string} _transcript - Transcript content to export.
 * @returns {string} Placeholder markdown content.
 */
export function exportTranscriptMarkdown(_transcript = "") {
  return "";
}

/**
 * Exports transcript text as placeholder plain text content.
 *
 * @param {string} _transcript - Transcript content to export.
 * @returns {string} Placeholder plain text content.
 */
export function exportTranscriptText(_transcript = "") {
  return "";
}

/**
 * Exports the current session as a downloadable JSON file.
 *
 * @param {Array<{ text: string, timestamp: string }>} transcript - Transcript entries.
 * @param {Array<{ id: string, timestamp: string, suggestions: Array<unknown> }>} suggestionBatches - Suggestion history.
 * @param {Array<{ role: string, content: string, timestamp: string }>} chatHistory - Chat history.
 */
export function exportSession(transcript = [], suggestionBatches = [], chatHistory = []) {
  const exportedDate = new Date().toISOString().slice(0, 10);
  const payload = {
    exportedAt: new Date().toISOString(),
    transcript,
    suggestionBatches,
    chatHistory,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = objectUrl;
  anchor.download = `twinmind-session-${exportedDate}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(objectUrl);
}

/**
 * Placeholder default export service object.
 *
 * @type {{
 *   exportTranscriptMarkdown: typeof exportTranscriptMarkdown,
 *   exportTranscriptText: typeof exportTranscriptText,
 *   exportSession: typeof exportSession
 * }}
 */
const exportService = {
  exportTranscriptMarkdown,
  exportTranscriptText,
  exportSession,
};

export default exportService;
