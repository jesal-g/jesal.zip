// Tells the code in a drill's question from the words around it, so each can look like what it is.
// A line that starts with a signature, like "bool push(const T&): false when full.", is {code, words}.
// A line that's all code has no words, and a plain sentence has no code.
const TYPE = String.raw`(?:(?:std::[\w:]+(?:<.*>)?|void|bool|int|double)\s+)?`;
const SIGNATURE = new RegExp(String.raw`^(${TYPE}@?\w+(?:<\w+>)?\([^)]*\)(?: const)?)(.*)$`);

export function splitLine(line) {
  if (/^template\s*</.test(line)) return { code: line, words: "" };
  const m = SIGNATURE.exec(line);
  return m ? { code: m[1], words: m[2] } : { code: "", words: line };
}

// In a sentence, something shown exactly as printed has two spaces around it, and a name can be in backticks
export const splitPrinted = (words) => words.split(/ {2}|`/).map((text, i) => ({ text: text.trim(), printed: i % 2 === 1 })).filter((p) => p.text);
