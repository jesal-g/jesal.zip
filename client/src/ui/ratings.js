// How an attempt went. Same order, names and colors wherever you rate something or look back at it.
export const RATINGS = [
  { result: "fail", label: "Failed", color: "red" },
  { result: "hint", label: "Struggled", color: "yellow" },
  { result: "ok", label: "Clean", color: "green" },
];
export const ratingOf = (result) => RATINGS.find((r) => r.result === result);
