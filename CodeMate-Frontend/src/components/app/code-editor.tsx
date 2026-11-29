import CodeMirror from "@uiw/react-codemirror";
import { HighlightStyle, syntaxHighlighting, type LanguageSupport } from "@codemirror/language";
import { EditorView } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { useEffect, useMemo, useState } from "react";
import type { Language } from "@/types/domain";

export interface CodeEditorProps {
  value: string;
  language: Language;
  ariaLabel: string;
  readOnly?: boolean;
  editable?: boolean;
  placeholder?: string;
  onChange?: (value: string) => void;
}

const EDITOR_SETUP = {
  lineNumbers: true,
  highlightActiveLineGutter: true,
  foldGutter: true,
  dropCursor: false,
  indentOnInput: true,
  bracketMatching: true,
  closeBrackets: true,
  autocompletion: false,
  highlightActiveLine: true,
  highlightSelectionMatches: true,
  tabSize: 4,
} as const;

const EDITOR_THEME = EditorView.theme(
  {
    "&": {
      height: "100%",
      color: "#dce5de",
      backgroundColor: "#0d100e",
      fontSize: "12px",
    },
    "&.cm-focused": { outline: "none" },
    ".cm-scroller": {
      overflow: "auto",
      fontFamily: "var(--font-code), ui-monospace, SFMono-Regular, monospace",
      lineHeight: "1.72",
    },
    ".cm-content": { minHeight: "100%", padding: "14px 0", caretColor: "#a5c9ad" },
    ".cm-line": { padding: "0 16px" },
    ".cm-gutters": {
      minWidth: "48px",
      border: "none",
      backgroundColor: "#0d100e",
      color: "#657269",
    },
    ".cm-gutterElement": { padding: "0 12px 0 8px" },
    ".cm-activeLineGutter": { backgroundColor: "transparent", color: "#bac8bd" },
    ".cm-activeLine": { backgroundColor: "rgba(198, 219, 202, 0.035)" },
    ".cm-cursor": { borderLeftColor: "#a5c9ad" },
    ".cm-selectionBackground, ::selection": {
      backgroundColor: "rgba(113, 159, 124, 0.26) !important",
    },
    "&.cm-focused .cm-selectionBackground": {
      backgroundColor: "rgba(113, 159, 124, 0.32)",
    },
    ".cm-matchingBracket": {
      backgroundColor: "rgba(157, 201, 170, 0.14)",
      outline: "1px solid rgba(157, 201, 170, 0.35)",
    },
    ".cm-placeholder": { color: "#657269" },
    ".cm-tooltip": {
      border: "1px solid rgba(224, 237, 228, 0.13)",
      backgroundColor: "#171c18",
      color: "#dce5de",
    },
  },
  { dark: true },
);

const EDITOR_SYNTAX = syntaxHighlighting(
  HighlightStyle.define([
    { tag: tags.keyword, color: "#c5a8e8" },
    { tag: tags.controlKeyword, color: "#d1a5d6" },
    { tag: tags.definitionKeyword, color: "#c5a8e8" },
    { tag: tags.operatorKeyword, color: "#c5a8e8" },
    { tag: tags.string, color: "#a9c98f" },
    { tag: tags.number, color: "#d5b17b" },
    { tag: tags.bool, color: "#d5b17b" },
    { tag: tags.null, color: "#d5b17b" },
    { tag: tags.comment, color: "#748179", fontStyle: "italic" },
    { tag: tags.function(tags.variableName), color: "#8fc7c1" },
    { tag: tags.definition(tags.variableName), color: "#e1c98d" },
    { tag: tags.typeName, color: "#82b5d1" },
    { tag: tags.className, color: "#82b5d1" },
    { tag: tags.propertyName, color: "#d6dfd8" },
    { tag: tags.operator, color: "#a8b5ab" },
    { tag: tags.punctuation, color: "#a8b5ab" },
    { tag: tags.invalid, color: "#f08d87", textDecoration: "underline wavy" },
  ]),
);

/**
 * Each grammar is a separate dynamic import so a language pack is fetched only
 * when it is actually selected, keeping the route's initial payload small.
 */
const LANGUAGE_LOADERS: Record<Language, () => Promise<LanguageSupport>> = {
  python: async () => (await import("@codemirror/lang-python")).python(),
  java: async () => (await import("@codemirror/lang-java")).java(),
  c: async () => (await import("@codemirror/lang-cpp")).cpp(),
  cpp: async () => (await import("@codemirror/lang-cpp")).cpp(),
  javascript: async () => (await import("@codemirror/lang-javascript")).javascript(),
  typescript: async () =>
    (await import("@codemirror/lang-javascript")).javascript({ typescript: true }),
};

export default function CodeEditor({
  value,
  language,
  ariaLabel,
  readOnly = false,
  editable = true,
  placeholder,
  onChange,
}: CodeEditorProps) {
  const [languageSupport, setLanguageSupport] = useState<LanguageSupport | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLanguageSupport(null);
    LANGUAGE_LOADERS[language]()
      .then((support) => {
        if (!cancelled) setLanguageSupport(support);
      })
      .catch(() => {
        // Highlighting is progressive: a failed grammar keeps the editor usable.
        if (!cancelled) setLanguageSupport(null);
      });
    return () => {
      cancelled = true;
    };
  }, [language]);

  const extensions = useMemo(() => {
    const base = [EDITOR_THEME, EDITOR_SYNTAX, EditorView.contentAttributes.of({ "aria-label": ariaLabel })];
    return languageSupport ? [languageSupport, ...base] : base;
  }, [languageSupport, ariaLabel]);

  return (
    <CodeMirror
      value={value}
      {...(onChange ? { onChange } : {})}
      extensions={extensions}
      basicSetup={EDITOR_SETUP}
      theme="dark"
      height="100%"
      className="optimizer-codemirror"
      readOnly={readOnly}
      editable={editable}
      {...(placeholder ? { placeholder } : {})}
      aria-label={ariaLabel}
    />
  );
}
