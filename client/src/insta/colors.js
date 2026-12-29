// The pastels of the site's background, plus a dot strong enough to read on white
export const TINT = {
  green: ["#b0ecb0", "#3f9e4d"],
  yellow: ["#ffee99", "#c79a00"],
  peach: ["#ffd19c", "#dd7a17"],
  blue: ["#b5d8ff", "#2f7fdc"],
  pink: ["#ffc4d8", "#d9487d"],
  teal: ["#a5e6dd", "#1f968c"],
  violet: ["#d6c8ff", "#7d5bd6"],
  lime: ["#dcf29b", "#7f9f12"],
  red: ["#ffbcae", "#d9492f"],
  gray: ["#e2e6ea", "#7b8794"],
};
export const tint = (color) => (TINT[color] || TINT.gray)[0];
export const dot = (color) => (TINT[color] || TINT.gray)[1];
