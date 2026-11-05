import { cpp } from '@codemirror/lang-cpp'
import { go } from '@codemirror/lang-go'
import { java } from '@codemirror/lang-java'
import { javascript } from '@codemirror/lang-javascript'
import { python } from '@codemirror/lang-python'
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { bracketMatching, HighlightStyle, indentOnInput, syntaxHighlighting } from '@codemirror/language'
import { Compartment, EditorState } from '@codemirror/state'
import { drawSelection, EditorView, highlightActiveLine, keymap, lineNumbers } from '@codemirror/view'
import { tags as t } from '@lezer/highlight'
import { useEffect, useRef } from 'react'

const languageSupport: Record<string, () => ReturnType<typeof python>> = {
  python: () => python(),
  typescript: () => javascript({ typescript: true }),
  javascript: () => javascript(),
  java: () => java(),
  cpp: () => cpp(),
  go: () => go(),
}
// an attempt can carry a language this list doesn't have; it still has to open
const support = (language: string) => (languageSupport[language] ?? languageSupport.python)()

// Syntax colors stay inside the ink ladder plus the one accent (DESIGN.md: code editor).
const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.definitionKeyword, t.moduleKeyword, t.self], color: 'var(--color-primary-hover)' },
  { tag: [t.string, t.special(t.string), t.regexp], color: 'var(--color-ink-muted)' },
  { tag: [t.number, t.bool, t.null, t.atom], color: 'var(--color-ink-muted)' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: 'var(--color-ink-tertiary)', fontStyle: 'italic' },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.definition(t.function(t.variableName)), t.className, t.typeName], color: 'var(--color-ink)', fontWeight: '500' },
  { tag: [t.variableName, t.propertyName, t.operator, t.punctuation], color: 'var(--color-ink)' },
])

const theme = EditorView.theme(
  {
    '&': {
      backgroundColor: 'var(--color-surface-1)',
      color: 'var(--color-ink)',
      border: '1px solid var(--color-hairline)',
      borderRadius: 'var(--radius-md)',
      fontSize: '13px',
      maxHeight: '480px',
    },
    '&.cm-focused': {
      outline: '2px solid color-mix(in srgb, var(--color-primary) 50%, transparent)',
      outlineOffset: '2px',
    },
    '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '1.55', overflow: 'auto' },
    '.cm-content': { padding: '10px 0', minHeight: '220px', caretColor: 'var(--color-ink)' },
    '.cm-gutters': { backgroundColor: 'transparent', color: 'var(--color-ink-tertiary)', border: 'none' },
    '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'transparent' },
    '&.cm-focused .cm-activeLine': { backgroundColor: 'var(--color-surface-2)' },
    '.cm-cursor': { borderLeftColor: 'var(--color-ink)' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
      backgroundColor: 'color-mix(in srgb, var(--color-primary) 30%, transparent)',
    },
    '.cm-tooltip': {
      backgroundColor: 'var(--color-surface-3)',
      border: '1px solid var(--color-hairline-strong)',
      borderRadius: 'var(--radius-md)',
    },
  },
  { dark: true },
)

const readOnlyTheme = EditorView.theme({ '.cm-content': { minHeight: '0' } })

/** Uncontrolled after mount: `initialValue` seeds the doc, `onChange` reports edits. */
export function CodeEditor({
  initialValue,
  onChange,
  language,
  label,
  readOnly,
}: {
  initialValue: string
  onChange?: (value: string) => void
  language: string
  label: string
  readOnly?: boolean
}) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const languageSlot = useRef(new Compartment())
  const onChangeRef = useRef(onChange)

  useEffect(() => {
    onChangeRef.current = onChange
  })

  useEffect(() => {
    const editor = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: initialValue,
        extensions: [
          // minimal on purpose: no autocomplete or folding, this is for pasting and touching up solutions
          lineNumbers(),
          history(),
          drawSelection(),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          readOnly
            ? [EditorState.readOnly.of(true), EditorView.editable.of(false), readOnlyTheme]
            : [highlightActiveLine(), keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab])],
          theme,
          syntaxHighlighting(highlight),
          languageSlot.current.of(support(language)),
          EditorView.contentAttributes.of({ 'aria-label': label }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onChangeRef.current?.(update.state.doc.toString())
          }),
        ],
      }),
    })
    view.current = editor
    return () => editor.destroy()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount once; language changes are applied below
  }, [])

  useEffect(() => {
    view.current?.dispatch({ effects: languageSlot.current.reconfigure(support(language)) })
  }, [language])

  return <div ref={host} />
}
