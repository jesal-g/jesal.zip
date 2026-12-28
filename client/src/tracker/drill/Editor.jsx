import { useEffect, useRef } from "react";
import * as monaco from "monaco-editor/editor/editor.api.js";
import EditorWorker from "monaco-editor/editor/editor.worker.js?worker";
// The editing basics of VS Code, one by one. Autocomplete ("suggest"), parameter hints and
// snippets are left out on purpose: this page is for writing code with no help.
import "monaco-editor/features/bracketMatching/register.js";
import "monaco-editor/features/caretOperations/register.js";
import "monaco-editor/features/clipboard/register.js";
import "monaco-editor/features/codeEditor/register.js";
import "monaco-editor/features/comment/register.js";
import "monaco-editor/features/cursorUndo/register.js";
import "monaco-editor/features/find/register.js";
import "monaco-editor/features/folding/register.js";
import "monaco-editor/features/indentation/register.js";
import "monaco-editor/features/iPadShowKeyboard/register.js";
import "monaco-editor/features/lineSelection/register.js";
import "monaco-editor/features/linesOperations/register.js";
import "monaco-editor/features/multicursor/register.js";
import "monaco-editor/features/smartSelect/register.js";
import "monaco-editor/features/toggleTabFocusMode/register.js";
import "monaco-editor/features/wordOperations/register.js";
import "monaco-editor/features/wordPartOperations/register.js";
import "monaco-editor/languages/definitions/cpp/register.js";
import "monaco-editor/languages/definitions/python/register.js";

self.MonacoEnvironment = { getWorker: () => new EditorWorker() };

// Changing `version` replaces the text (used by "Start over").
const Editor = ({ lang, initial, version, onChange, onRun }) => {
  const box = useRef(null);
  const calls = useRef({});
  calls.current = { onChange, onRun };

  useEffect(() => {
    const editor = monaco.editor.create(box.current, {
      value: initial,
      language: lang,
      theme: "vs-dark",
      automaticLayout: true,
      fontSize: 14,
      tabSize: 4,
      insertSpaces: true,
      detectIndentation: false,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      padding: { top: 12, bottom: 12 },
      quickSuggestions: false,
      suggestOnTriggerCharacters: false,
      wordBasedSuggestions: "off",
      occurrencesHighlight: "off",
      ariaLabel: "Your code. Press Control M to make Tab move focus.",
    });
    const sub = editor.onDidChangeModelContent(() => calls.current.onChange(editor.getValue()));
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => calls.current.onRun());
    editor.focus();
    return () => {
      sub.dispose();
      editor.getModel()?.dispose();
      editor.dispose();
    };
    // A new editor only for a new drill or "Start over"; typing must not rebuild it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, version]);

  return <div ref={box} className="absolute inset-0" />;
};

export default Editor;
