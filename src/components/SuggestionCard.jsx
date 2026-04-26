const TYPE_STYLES = {
  question: "bg-blue-100 text-blue-700 ring-blue-200",
  "fact-check": "bg-amber-100 text-amber-700 ring-amber-200",
  "talking-point": "bg-green-100 text-green-700 ring-green-200",
  clarification: "bg-purple-100 text-purple-700 ring-purple-200",
  answer: "bg-teal-100 text-teal-700 ring-teal-200",
};

/**
 * Renders one clickable suggestion card.
 *
 * @param {{
 *   suggestion: { id: string, type: string, preview: string, detail: string },
 *   onClick: (suggestion: { id: string, type: string, preview: string, detail: string }) => void
 * }} props - Card props.
 * @returns {JSX.Element}
 */
export default function SuggestionCard({ suggestion, onClick }) {
  const type = suggestion?.type || "clarification";
  const badgeClass = TYPE_STYLES[type] || TYPE_STYLES.clarification;

  return (
    <button
      type="button"
      onClick={() => onClick?.(suggestion)}
      className="w-full rounded-lg border border-slate-200 bg-white p-4 text-left shadow-sm transition duration-200 hover:scale-[1.01] hover:shadow-md"
    >
      <span className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ring-1 ${badgeClass}`}>
        {type}
      </span>
      <p className="mt-3 text-sm leading-relaxed text-slate-800">{suggestion?.preview || ""}</p>
    </button>
  );
}
