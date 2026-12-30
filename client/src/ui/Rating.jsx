import { PRESS } from "./Button";
import { dot, tint } from "./colors";
import { RATINGS, ratingOf } from "./ratings";
import { Dot } from "./Tag";

// On a narrow button the line breaks after "back", so the days stay together
const When = ({ says }) => says.startsWith("back ") ? <>back <span className="whitespace-nowrap">{says.slice(5)}</span></> : says;

// disabled: true for all of them, or a function that says which
// when: a function that says when it comes back after each one, like "back in 3 days"
export const RatingButtons = ({ onRate, when, disabled = false }) => (
  <div className="grid grid-cols-3 gap-2">
    {RATINGS.map((r) => (
      <button key={r.result} type="button" onClick={() => onRate(r.result)}
        disabled={typeof disabled === "function" ? disabled(r.result) : disabled}
        className={`grid min-w-0 content-start rounded border px-2.5 py-1.5 text-left text-sm text-gray-900 ${PRESS} hover:brightness-95 enabled:active:brightness-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 disabled:grayscale`}
        style={{ background: tint(r.color), borderColor: dot(r.color) }}>
        <span className="font-bold">{r.label}</span>
        {when && <span className="text-small text-gray-800"><When says={when(r.result)} /></span>}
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
