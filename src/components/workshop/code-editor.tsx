"use client";

import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { bracketMatching, indentOnInput, indentUnit, StreamLanguage } from "@codemirror/language";
import { csharp } from "@codemirror/legacy-modes/mode/clike";
import { lintGutter, setDiagnostics } from "@codemirror/lint";
import { EditorState } from "@codemirror/state";
import { oneDark } from "@codemirror/theme-one-dark";
import { drawSelection, EditorView, highlightActiveLine, keymap, lineNumbers } from "@codemirror/view";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { explainDiagnostic, type Diagnostic } from "@/lib/csharp";

export type CodeHandle = { goTo: (offset: number) => void };
type Props = { ref: Ref<CodeHandle>; initialCode: string; diagnostics: Diagnostic[]; onChange: (code: string) => void };

/** Đổi `key` để nạp code khác. `diagnostics` chỉ gồm lỗi của file này. */
export function CodeEditor({ ref, initialCode, diagnostics, onChange }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  useImperativeHandle(ref, () => ({
    goTo: (offset) => {
      const editor = view.current!;
      const at = Math.min(offset, editor.state.doc.length);
      editor.dispatch({ selection: { anchor: at }, effects: EditorView.scrollIntoView(at, { y: "center" }) });
      editor.focus();
    },
  }), []);
  const initial = useRef({ initialCode, onChange });

  useEffect(() => {
    const editor = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: initial.current.initialCode,
        extensions: [
          lineNumbers(), history(), drawSelection(), EditorView.lineWrapping, highlightActiveLine(), indentOnInput(), bracketMatching(), lintGutter(),
          indentUnit.of("    "), StreamLanguage.define(csharp), oneDark,
          // Tab thụt dòng; nhấn Escape rồi Tab để rời khung soạn code
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          EditorView.contentAttributes.of({ "aria-label": "Khung soạn code C#" }),
          EditorView.theme({ "&": { height: "100%", fontSize: "14px" }, ".cm-scroller": { fontFamily: "var(--font-code), monospace", lineHeight: "1.7" } }),
          EditorView.updateListener.of((u) => { if (u.docChanged) initial.current.onChange(u.state.doc.toString()); }),
        ],
      }),
    });
    view.current = editor;
    return () => editor.destroy();
  }, []);

  useEffect(() => {
    const editor = view.current!;
    const max = editor.state.doc.length;
    editor.dispatch(setDiagnostics(editor.state, diagnostics.map((d) => ({
      from: Math.min(d.from, max), to: Math.min(Math.max(d.to, d.from + 1), max), severity: d.severity, message: explainDiagnostic(d),
    }))));
  }, [diagnostics]);

  return <div ref={host} className="size-full overflow-hidden bg-[#282c34]" />;
}
