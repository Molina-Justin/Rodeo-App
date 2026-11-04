import { Markdown } from '@tiptap/markdown'
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import type { ReactNode } from 'react'
import { cn } from '../../lib/utils'
import { BoldIcon, CodeBlockIcon, CodeIcon, ItalicIcon, ListIcon, ListOrderedIcon } from '../ui/icons'

const extensions = [StarterKit.configure({ heading: { levels: [3] }, link: false }), Markdown]

/** Rich text that stores markdown. Typing `**bold**`, `- ` or ``` also works. */
export function NotesEditor({
  initialValue,
  onChange,
  label,
  autofocus = false,
}: {
  initialValue: string
  onChange: (markdown: string) => void
  label: string
  autofocus?: boolean
}) {
  const editor = useEditor({
    extensions,
    content: initialValue,
    contentType: 'markdown',
    autofocus,
    editorProps: {
      attributes: { class: 'notes min-h-40 px-3 py-2.5 outline-none', 'aria-label': label, 'aria-multiline': 'true' },
    },
    onUpdate: ({ editor }) => onChange(editor.getMarkdown()),
  })

  return (
    <div className="rounded-md border border-hairline bg-surface-1 transition-colors duration-120 ease-out focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary/50 hover:border-hairline-strong">
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  )
}

function Toolbar({ editor }: { editor: Editor }) {
  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      code: editor.isActive('code'),
      bulletList: editor.isActive('bulletList'),
      orderedList: editor.isActive('orderedList'),
      codeBlock: editor.isActive('codeBlock'),
    }),
  })
  const chain = () => editor.chain().focus()

  return (
    <div role="toolbar" aria-label="Formatting" className="flex gap-0.5 border-b border-hairline p-1">
      <Tool label="Bold" active={active.bold} onClick={() => chain().toggleBold().run()}>
        <BoldIcon />
      </Tool>
      <Tool label="Italic" active={active.italic} onClick={() => chain().toggleItalic().run()}>
        <ItalicIcon />
      </Tool>
      <Tool label="Inline code" active={active.code} onClick={() => chain().toggleCode().run()}>
        <CodeIcon />
      </Tool>
      <span aria-hidden className="mx-1 my-1.5 w-px bg-hairline" />
      <Tool label="Bulleted list" active={active.bulletList} onClick={() => chain().toggleBulletList().run()}>
        <ListIcon />
      </Tool>
      <Tool label="Numbered list" active={active.orderedList} onClick={() => chain().toggleOrderedList().run()}>
        <ListOrderedIcon />
      </Tool>
      <Tool label="Code block" active={active.codeBlock} onClick={() => chain().toggleCodeBlock().run()}>
        <CodeBlockIcon />
      </Tool>
    </div>
  )
}

function Tool({ label, active, onClick, children }: { label: string; active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'flex size-7 items-center justify-center rounded-sm transition-colors duration-120 ease-out max-md:size-9',
        active ? 'bg-surface-3 text-ink' : 'text-ink-subtle hover:bg-surface-2 hover:text-ink',
      )}
    >
      {children}
    </button>
  )
}

/** Read-only rendering of stored markdown with the same typography as the editor. */
export function NotesView({ markdown }: { markdown: string }) {
  const editor = useEditor({
    extensions,
    content: markdown,
    contentType: 'markdown',
    editable: false,
    // framed like the read-only code block above it
    editorProps: { attributes: { class: 'notes rounded-md border border-hairline bg-surface-1 px-3 py-2.5 outline-none' } },
  })
  return <EditorContent editor={editor} />
}
