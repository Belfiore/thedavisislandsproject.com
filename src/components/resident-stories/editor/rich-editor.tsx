'use client'
// The writing surface. TipTap with a deliberately small set of tools: paragraphs, two heading
// sizes, bold, italic, links, quotes, lists and the contributor's own photos. Anything pasted
// from elsewhere is reduced to those. The server rebuilds the document again on every save
// (rich-text.ts), so this file is a convenience, not a safeguard.
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { Node, mergeAttributes } from '@tiptap/core'
import { EditorContent, NodeViewWrapper, ReactNodeViewRenderer, useEditor, useEditorState, type Editor, type NodeViewProps } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Placeholder } from '@tiptap/extensions'
import { Bold, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered, Pilcrow, Quote, Redo2, Undo2, X } from 'lucide-react'
import { safeHref } from '@/resident-stories/rich-text'
import type { StoryDoc } from '@/resident-stories/types'
import type { DraftPhoto } from './photo-manager'

const PhotosContext = createContext<DraftPhoto[]>([])

function PhotoView({ node, deleteNode, selected }: NodeViewProps) {
  const photos = useContext(PhotosContext)
  const index = photos.findIndex((p) => p.id === node.attrs.mediaId)
  const photo = photos[index]
  return (
    <NodeViewWrapper as="figure" className={'rsInlinePhoto' + (selected ? ' ProseMirror-selectednode' : '')} data-drag-handle contentEditable={false}>
      {photo?.preview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo.preview} alt={photo.alt_text || ''} />
      ) : (
        <div className="rsThumbEmpty" style={{ height: 120 }} />
      )}
      <figcaption>
        {photo ? `Photo ${index + 1}${photo.caption ? ': ' + photo.caption : ''}` : 'This photo was removed.'}
        {' '}
        <button type="button" className="rsLinkButton" onClick={() => deleteNode()}>
          Take out of the story
        </button>
      </figcaption>
    </NodeViewWrapper>
  )
}

/** A photo placed in the story. It holds only the photo's id; its words live with the photo. */
const ResidentPhoto = Node.create({
  name: 'residentPhoto',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,
  addAttributes() {
    return {
      mediaId: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-resident-photo'),
        renderHTML: (attrs) => ({ 'data-resident-photo': attrs.mediaId }),
      },
    }
  },
  parseHTML() {
    return [{ tag: 'figure[data-resident-photo]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return ['figure', mergeAttributes(HTMLAttributes)]
  },
  addNodeView() {
    return ReactNodeViewRenderer(PhotoView)
  },
})

export function insertPhoto(editor: Editor | null, mediaId: string) {
  if (!editor) return
  editor.chain().focus().insertContent({ type: 'residentPhoto', attrs: { mediaId } }).run()
}

/** Takes every copy of a photo out of the document, for when the photo itself is removed. */
export function removePhotoNodes(editor: Editor | null, mediaId: string, replaceWith?: string) {
  if (!editor) return
  const { tr } = editor.state
  const hits: { pos: number; size: number }[] = []
  editor.state.doc.descendants((n, pos) => {
    if (n.type.name === 'residentPhoto' && n.attrs.mediaId === mediaId) hits.push({ pos, size: n.nodeSize })
  })
  if (!hits.length) return
  for (const h of hits.reverse()) {
    if (replaceWith) tr.setNodeMarkup(h.pos, undefined, { mediaId: replaceWith })
    else tr.delete(h.pos, h.pos + h.size)
  }
  editor.view.dispatch(tr)
}

type Props = {
  initial: StoryDoc
  photos: DraftPhoto[]
  readOnly: boolean
  onChange: (doc: StoryDoc) => void
  onReady: (editor: Editor) => void
  invalid?: boolean
}

export function RichEditor({ initial, photos, readOnly, onChange, onReady, invalid }: Props) {
  const changeRef = useRef(onChange)
  useEffect(() => {
    changeRef.current = onChange
  })
  const editor = useEditor({
    immediatelyRender: false,
    editable: !readOnly,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        strike: false,
        underline: false,
        horizontalRule: false,
        link: {
          openOnClick: false,
          autolink: true,
          linkOnPaste: true,
          defaultProtocol: 'https',
          protocols: ['http', 'https'],
          isAllowedUri: (url) => safeHref(url) !== null,
          HTMLAttributes: { rel: 'nofollow ugc noopener noreferrer', target: null },
        },
      }),
      Placeholder.configure({ placeholder: 'Start with a moment you remember. Where were you, and who was there?' }),
      ResidentPhoto,
    ],
    content: initial.content.length ? initial : undefined,
    editorProps: {
      attributes: {
        'aria-label': 'Your story',
        'aria-multiline': 'true',
        role: 'textbox',
        'data-testid': 'story-body',
        ...(invalid ? { 'aria-invalid': 'true' } : {}),
      },
    },
    onUpdate: ({ editor }) => changeRef.current(editor.getJSON() as StoryDoc),
  })

  useEffect(() => {
    if (editor) onReady(editor)
  }, [editor, onReady])
  useEffect(() => {
    editor?.setEditable(!readOnly)
  }, [editor, readOnly])

  return (
    <PhotosContext.Provider value={photos}>
      {!readOnly && <Toolbar editor={editor} photos={photos} />}
      <div className="rsEditorSurface">
        <EditorContent editor={editor} />
      </div>
    </PhotosContext.Provider>
  )
}

function Toolbar({ editor, photos }: { editor: Editor | null; photos: DraftPhoto[] }) {
  const [linking, setLinking] = useState(false)
  const [href, setHref] = useState('')
  const [linkError, setLinkError] = useState('')
  const [choosing, setChoosing] = useState(false)
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            paragraph: e.isActive('paragraph'),
            h2: e.isActive('heading', { level: 2 }),
            h3: e.isActive('heading', { level: 3 }),
            bold: e.isActive('bold'),
            italic: e.isActive('italic'),
            link: e.isActive('link'),
            quote: e.isActive('blockquote'),
            bullet: e.isActive('bulletList'),
            ordered: e.isActive('orderedList'),
            undo: e.can().undo(),
            redo: e.can().redo(),
          }
        : null,
  })
  if (!editor || !state) return <div className="rsToolbar" aria-hidden style={{ minHeight: 58 }} />
  const chain = () => editor.chain().focus()
  const tool = (label: string, icon: React.ReactNode, pressed: boolean | null, run: () => void, disabled = false) => (
    <button type="button" aria-label={label} title={label} aria-pressed={pressed ?? undefined} onClick={run} disabled={disabled}>
      {icon}
    </button>
  )
  function openLink() {
    setHref((editor!.getAttributes('link').href as string) ?? '')
    setLinkError('')
    setLinking(true)
  }
  function applyLink(e: React.FormEvent) {
    e.preventDefault()
    if (!href.trim()) {
      chain().extendMarkRange('link').unsetLink().run()
      return setLinking(false)
    }
    const withScheme = /^[a-z]+:/i.test(href.trim()) ? href.trim() : 'https://' + href.trim()
    const safe = safeHref(withScheme)
    if (!safe) return setLinkError('That does not look like a web address. It should start with https://')
    if (editor!.state.selection.empty && !editor!.isActive('link')) chain().insertContent({ type: 'text', text: safe, marks: [{ type: 'link', attrs: { href: safe } }] }).run()
    else chain().extendMarkRange('link').setLink({ href: safe }).run()
    setLinking(false)
  }
  const ready = photos.filter((p) => p.upload_state === 'ready')
  return (
    <div className="rsToolbarWrap">
      <div className="rsToolbar" role="toolbar" aria-label="Formatting" onMouseDown={(e) => e.preventDefault()}>
        {tool('Paragraph', <Pilcrow size={18} />, state.paragraph, () => chain().setParagraph().run())}
        {tool('Large heading', <Heading2 size={19} />, state.h2, () => chain().toggleHeading({ level: 2 }).run())}
        {tool('Small heading', <Heading3 size={19} />, state.h3, () => chain().toggleHeading({ level: 3 }).run())}
        <span className="sep" />
        {tool('Bold', <Bold size={18} />, state.bold, () => chain().toggleBold().run())}
        {tool('Italic', <Italic size={18} />, state.italic, () => chain().toggleItalic().run())}
        {tool('Link', <Link2 size={18} />, state.link, openLink)}
        <span className="sep" />
        {tool('Quote', <Quote size={18} />, state.quote, () => chain().toggleBlockquote().run())}
        {tool('Bulleted list', <List size={19} />, state.bullet, () => chain().toggleBulletList().run())}
        {tool('Numbered list', <ListOrdered size={19} />, state.ordered, () => chain().toggleOrderedList().run())}
        <span className="sep" />
        <button type="button" onClick={() => setChoosing((v) => !v)} aria-expanded={choosing} disabled={!ready.length} title={ready.length ? 'Place a photo in the story' : 'Add photos in the Photos panel first'}>
          <ImagePlus size={18} aria-hidden /> Photo
        </button>
        <span className="sep" />
        {tool('Undo', <Undo2 size={18} />, null, () => chain().undo().run(), !state.undo)}
        {tool('Redo', <Redo2 size={18} />, null, () => chain().redo().run(), !state.redo)}
      </div>
      {linking && (
        <form className="rsToolbarPop" onSubmit={applyLink}>
          <label className="rsField">
            Web address
            <input type="url" inputMode="url" value={href} onChange={(e) => setHref(e.target.value)} placeholder="https://" autoFocus aria-invalid={linkError ? true : undefined} />
            {linkError && <span className="rsFieldError">{linkError}</span>}
          </label>
          <div className="rsActions">
            <button type="submit" className="rsButton rsSmall">{href ? 'Add link' : 'Remove link'}</button>
            <button type="button" className="rsQuiet rsSmall" onClick={() => setLinking(false)}>Cancel</button>
          </div>
        </form>
      )}
      {choosing && (
        <div className="rsToolbarPop">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <strong>Place a photo where your cursor is</strong>
            <button type="button" aria-label="Close" onClick={() => setChoosing(false)}>
              <X size={18} />
            </button>
          </div>
          <ul className="rsPhotoChoices">
            {ready.map((p, i) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => {
                    insertPhoto(editor, p.id)
                    setChoosing(false)
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.thumb ? <img src={p.thumb} alt="" /> : <span className="rsThumbEmpty" />}
                  <span>Photo {i + 1}{p.caption ? ': ' + p.caption : ''}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
