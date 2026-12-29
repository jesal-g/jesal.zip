import { dot, tint } from "./colors";
import { RATINGS, ratingOf } from "./ratings";
import { Dot } from "./Tag";

// disabled: true for all of them, or a function that says which
export const RatingButtons = ({ onRate, disabled = false }) => (
  <div className="flex flex-wrap gap-2">
    {RATINGS.map((r) => (
      <button key={r.result} type="button" onClick={() => onRate(r.result)}
        disabled={typeof disabled === "function" ? disabled(r.result) : disabled}
        className="rounded border px-3 py-1.5 text-sm text-gray-900 hover:brightness-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 disabled:grayscale"
        style={{ background: tint(r.color), borderColor: dot(r.color) }}>
        {r.label}
      </button>
    ))}
  </div>
);

// The last few attempts as dots, oldest first
export const History = ({ attempts = [], last = 5 }) => (
  <span className="inline-flex items-center gap-1">
    {attempts.slice(-last).map((a, i) => (
      <Dot key={i} color={ratingOf(a.result)?.color} title={`${a.date}: ${ratingOf(a.result)?.label}`} />
    ))}
  </span>
);
