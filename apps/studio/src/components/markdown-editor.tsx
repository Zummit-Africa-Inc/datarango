"use client";

import { useEffect } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { Markdown } from "@tiptap/markdown";
import {
  Bold,
  Code,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Redo2,
  SquareCode,
  Strikethrough,
  Undo2,
} from "lucide-react";

import { cn } from "@datarango/ui";

/**
 * Rich text in, Markdown out. Learner pages render lesson bodies as Markdown
 * with no raw-HTML pass (creator content is untrusted), so the editor stores
 * exactly that: what the creator formats is what learners see, and nothing
 * the renderer would drop is ever saved.
 */
export const MarkdownEditor = ({
  value,
  onChange,
  placeholder = "Write the lesson…",
  editable = true,
  minHeight = "16rem",
  ariaLabel,
}: {
  value: string;
  onChange: (markdown: string) => void;
  placeholder?: string;
  editable?: boolean;
  minHeight?: string;
  ariaLabel?: string;
}) => {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: { openOnClick: false, autolink: true } }),
      Placeholder.configure({ placeholder }),
      Markdown,
    ],
    content: value,
    contentType: "markdown",
    editable,
    immediatelyRender: false,
    onUpdate: ({ editor }) => onChange(editor.getMarkdown()),
    editorProps: {
      attributes: {
        class:
          "prose dark:prose-invert prose-sm max-w-none focus:outline-none prose-headings:font-semibold prose-pre:bg-muted prose-pre:text-foreground",
        style: `min-height:${minHeight}`,
        ...(ariaLabel ? { "aria-label": ariaLabel } : {}),
      },
    },
  });

  // Follow the value when it changes from outside (another lesson selected).
  useEffect(() => {
    if (!editor || editor.isFocused) return;
    if (editor.getMarkdown() !== value) {
      editor.commands.setContent(value, { contentType: "markdown", emitUpdate: false });
    }
  }, [editor, value]);

  useEffect(() => {
    editor?.setEditable(editable);
  }, [editor, editable]);

  return (
    <div
      className={cn(
        "border-border bg-background focus-within:ring-ring overflow-hidden rounded-md border focus-within:ring-1",
        !editable && "bg-muted/30",
      )}
    >
      {editable && editor && <Toolbar editor={editor} />}
      <EditorContent editor={editor} className="px-4 py-3 text-sm" />
    </div>
  );
};

const Toolbar = ({ editor }: { editor: Editor }) => {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      codeBlock: e.isActive("codeBlock"),
      link: e.isActive("link"),
    }),
  });

  const chain = () => editor.chain().focus();
  const setLink = () => {
    const previous = editor.getAttributes("link").href as string | undefined;
    const href = window.prompt("Link address", previous ?? "https://");
    if (href === null) return;
    if (href.trim() === "") chain().extendMarkRange("link").unsetLink().run();
    else chain().extendMarkRange("link").setLink({ href: href.trim() }).run();
  };

  const buttons: { label: string; icon: typeof Bold; active?: boolean; run: () => void }[][] = [
    [
      {
        label: "Heading",
        icon: Heading2,
        active: state.h2,
        run: () => chain().toggleHeading({ level: 2 }).run(),
      },
      {
        label: "Subheading",
        icon: Heading3,
        active: state.h3,
        run: () => chain().toggleHeading({ level: 3 }).run(),
      },
    ],
    [
      { label: "Bold", icon: Bold, active: state.bold, run: () => chain().toggleBold().run() },
      {
        label: "Italic",
        icon: Italic,
        active: state.italic,
        run: () => chain().toggleItalic().run(),
      },
      {
        label: "Strikethrough",
        icon: Strikethrough,
        active: state.strike,
        run: () => chain().toggleStrike().run(),
      },
      {
        label: "Inline code",
        icon: Code,
        active: state.code,
        run: () => chain().toggleCode().run(),
      },
      { label: "Link", icon: Link2, active: state.link, run: setLink },
    ],
    [
      {
        label: "Bulleted list",
        icon: List,
        active: state.bullet,
        run: () => chain().toggleBulletList().run(),
      },
      {
        label: "Numbered list",
        icon: ListOrdered,
        active: state.ordered,
        run: () => chain().toggleOrderedList().run(),
      },
      {
        label: "Quote",
        icon: Quote,
        active: state.quote,
        run: () => chain().toggleBlockquote().run(),
      },
      {
        label: "Code block",
        icon: SquareCode,
        active: state.codeBlock,
        run: () => chain().toggleCodeBlock().run(),
      },
    ],
    [
      { label: "Undo", icon: Undo2, run: () => chain().undo().run() },
      { label: "Redo", icon: Redo2, run: () => chain().redo().run() },
    ],
  ];

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className="border-border bg-muted/40 flex flex-wrap items-center gap-1 border-b px-2 py-1.5"
    >
      {buttons.map((group, i) => (
        <div
          key={i}
          className={cn("flex items-center gap-0.5", i > 0 && "border-border border-l pl-1")}
        >
          {group.map(({ label, icon: Icon, active, run }) => (
            <button
              key={label}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={active}
              onClick={run}
              className={cn(
                "text-foreground-muted hover:bg-muted hover:text-foreground grid size-7 place-items-center rounded-sm transition-colors",
                active && "bg-muted text-foreground",
              )}
            >
              <Icon className="size-4" />
            </button>
          ))}
        </div>
      ))}
    </div>
  );
};
