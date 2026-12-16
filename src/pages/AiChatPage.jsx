import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Check, Copy, KeyRound, Menu, MessageSquare, Pencil, Plus, SendHorizontal, Sparkles, Trash2, X } from 'lucide-react'
import toast from 'react-hot-toast'

import {
  useAskAiMutation,
  useDeleteAiConversationMutation,
  useGetAiConversationQuery,
  useGetAiConversationsQuery,
  useGetAiStatusQuery,
  useRenameAiConversationMutation,
} from '../../features/ai/aiApi'
import Markdown from '../componenets/ai/Markdown'
import ConfirmDialog from '../componenets/ui/ConfirmDialog'

// On an empty chat: ask with one click
const SUGGESTIONS = [
  'How much did we sell this month? Compare it with last month.',
  'Which demos are overdue, and at which hospital?',
  'Whose warranty or AMC ends in the next 30 days?',
  'Which machines in stock are ready to send?',
  'Who are the top 5 hospitals this year?',
  'What happened today? Show the machine movements.',
]

/**
 * AI assistant (super admin only), like ChatGPT. Left: past chats (new, rename, delete). Right: the conversation.
 * Gemini answers by reading the app's real data (backend tools; it changes nothing).
 */
export default function AiChatPage() {
  const { id } = useParams()
  const chatId = id ? Number(id) : null
  const navigate = useNavigate()

  const { data: status, isLoading: statusLoading } = useGetAiStatusQuery()
  const { data: listData } = useGetAiConversationsQuery()
  const { data: chatData, isFetching: chatLoading, isError: chatMissing } = useGetAiConversationQuery(chatId, { skip: !chatId })
  const [ask, { isLoading: asking }] = useAskAiMutation()

  const [text, setText] = useState('')
  const [pending, setPending] = useState(null) // the question just sent (until the answer arrives)
  const [error, setError] = useState('')
  const [listOpen, setListOpen] = useState(false) // chat list on a phone
  const endRef = useRef(null)
  const inputRef = useRef(null)

  const chats = listData?.data ?? []
  const chat = chatId ? chatData?.data : null
  const messages = chat?.messages ?? []
  const configured = status?.data?.configured

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, pending, chatId])

  const send = async (raw) => {
    const message = (raw ?? text).trim()
    if (!message || asking) return
    setError('')
    setPending(message)
    setText('')
    try {
      const res = await ask({ conversation_id: chatId ?? undefined, message }).unwrap()
      if (!chatId) navigate(`/ai/${res.data.id}`)
    } catch (err) {
      setError(err?.data?.message ?? 'Could not get an answer. Please try again.')
      setText(message) // put the question back in the box so it can be sent again
    } finally {
      setPending(null)
      inputRef.current?.focus()
    }
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      send()
    }
  }

  const newChat = () => {
    setError('')
    setListOpen(false)
    navigate('/ai')
    inputRef.current?.focus()
  }

  if (statusLoading) return <p className="text-slate-500">Loading...</p>

  return (
    <div className="flex h-[calc(100dvh-6rem)] overflow-hidden rounded-xl border bg-white shadow-sm sm:h-[calc(100dvh-7rem)] lg:h-[calc(100dvh-8rem)]">
      {/* ---- Chats */}
      {listOpen && <div className="fixed inset-0 z-30 bg-slate-900/40 md:hidden" onClick={() => setListOpen(false)} />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r bg-white transition-transform md:static md:z-auto md:w-64 md:translate-x-0 ${
          listOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center gap-2 border-b p-3">
          <button type="button" onClick={newChat} className="btn btn-primary btn-sm flex-1">
            <Plus size={15} /> New chat
          </button>
          <button type="button" onClick={() => setListOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 md:hidden" aria-label="Close chats">
            <X size={18} />
          </button>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto p-2" aria-label="Chats">
          {chats.length === 0 && <p className="px-2 py-4 text-center text-xs text-slate-500">Your chats will show here.</p>}
          {chats.map((c) => (
            <ChatRow key={c.id} chat={c} active={c.id === chatId} onOpen={() => (setListOpen(false), setError(''))} onDeleted={() => c.id === chatId && navigate('/ai')} />
          ))}
        </nav>
        <p className="border-t px-3 py-2 text-[11px] text-slate-400">Only you see your chats. Answers come from Google Gemini and can be wrong: check before acting.</p>
      </aside>

      {/* ---- Baatcheet */}
      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-3 sm:px-4">
          <button type="button" onClick={() => setListOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden" aria-label="Show chats">
            <Menu size={18} />
          </button>
          <Sparkles size={18} className="shrink-0 text-violet-600" aria-hidden />
          <h1 className="truncate text-sm font-semibold text-slate-900">{chat?.title ?? 'AI assistant'}</h1>
          {status?.data?.model && <span className="ml-auto hidden shrink-0 text-xs text-slate-400 sm:block">{status.data.model}</span>}
        </header>

        <div className="flex-1 overflow-y-auto px-3 py-5 sm:px-6">
          <div className="mx-auto max-w-3xl space-y-5">
            {!configured ? (
              <SetupNotice />
            ) : chatId && chatMissing ? (
              <div className="py-16 text-center text-sm text-slate-500">
                This chat is not there any more. <button type="button" onClick={newChat} className="link-action">Start a new chat</button>
              </div>
            ) : chatId && chatLoading && !messages.length ? (
              <p className="py-16 text-center text-sm text-slate-500">Loading the chat...</p>
            ) : !messages.length && !pending ? (
              <Welcome onPick={(s) => send(s)} disabled={asking} />
            ) : (
              <>
                {messages.map((m) => <Bubble key={m.id} message={m} />)}
                {pending && (
                  <>
                    <Bubble message={{ role: 'user', content: pending }} />
                    <Thinking />
                  </>
                )}
              </>
            )}
            <div ref={endRef} />
          </div>
        </div>

        {/* ---- Likho */}
        {configured && (
          <div className="shrink-0 border-t p-3 sm:px-6">
            <div className="mx-auto max-w-3xl">
              {error && <p className="mb-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
              <form
                onSubmit={(e) => (e.preventDefault(), send())}
                className="flex items-end gap-2 rounded-xl border border-slate-300 bg-white p-2 shadow-sm focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20"
              >
                <textarea
                  ref={inputRef}
                  value={text}
                  onChange={(e) => setText(e.target.value.slice(0, 4000))}
                  onKeyDown={onKeyDown}
                  rows={1}
                  placeholder="Ask about sales, stock, demos, repairs, warranties..."
                  aria-label="Your question"
                  className="max-h-40 min-h-[2.25rem] flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-slate-900 outline-none [field-sizing:content] placeholder:text-slate-400"
                  disabled={asking}
                />
                <button type="submit" disabled={asking || !text.trim()} className="btn btn-primary !px-3" aria-label="Send">
                  <SendHorizontal size={17} />
                </button>
              </form>
              <p className="mt-1.5 text-center text-[11px] text-slate-400">Enter to send, Shift + Enter for a new line. The AI only reads your data; it cannot change anything.</p>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

function ChatRow({ chat, active, onOpen, onDeleted }) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(chat.title)
  const [confirm, setConfirm] = useState(false)
  const [rename] = useRenameAiConversationMutation()
  const [remove, { isLoading: deleting }] = useDeleteAiConversationMutation()

  const save = async () => {
    const t = title.trim()
    setEditing(false)
    if (!t || t === chat.title) return setTitle(chat.title)
    try {
      await rename({ id: chat.id, title: t.slice(0, 120) }).unwrap()
    } catch {
      toast.error('Could not rename the chat.')
      setTitle(chat.title)
    }
  }

  if (editing) {
    return (
      <input
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => (e.key === 'Enter' ? save() : e.key === 'Escape' && (setTitle(chat.title), setEditing(false)))}
        className="input !py-1.5"
        aria-label="Chat name"
      />
    )
  }

  return (
    <div className={`group flex items-center rounded-lg ${active ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-100'}`}>
      <Link to={`/ai/${chat.id}`} onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-2 text-sm" title={chat.title}>
        <MessageSquare size={15} className="shrink-0 opacity-60" aria-hidden />
        <span className="truncate">{chat.title}</span>
      </Link>
      <div className={`flex shrink-0 pr-1 ${active ? '' : 'md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100'}`}>
        <button type="button" onClick={() => setEditing(true)} className="rounded p-1.5 text-slate-500 hover:text-slate-900" aria-label={`Rename ${chat.title}`}>
          <Pencil size={13} />
        </button>
        <button type="button" onClick={() => setConfirm(true)} className="rounded p-1.5 text-slate-500 hover:text-red-600" aria-label={`Delete ${chat.title}`}>
          <Trash2 size={13} />
        </button>
      </div>
      {confirm && (
        <ConfirmDialog
          title="Delete this chat?"
          message={`"${chat.title}" and all its messages will be removed.`}
          loading={deleting}
          onClose={() => setConfirm(false)}
          onConfirm={async () => {
            try {
              await remove(chat.id).unwrap()
              setConfirm(false)
              onDeleted()
            } catch {
              toast.error('Could not delete the chat.')
            }
          }}
        />
      )}
    </div>
  )
}

function Bubble({ message }) {
  const [copied, setCopied] = useState(false)
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-brand-600 px-4 py-2.5 text-sm whitespace-pre-wrap text-white">{message.content}</div>
      </div>
    )
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Could not copy.')
    }
  }

  return (
    <div className="group flex gap-3">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-50 text-violet-600" aria-hidden>
        <Sparkles size={15} />
      </span>
      <div className="min-w-0 flex-1 text-slate-800">
        <Markdown text={message.content} />
        <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-400">
          <button type="button" onClick={copy} className="inline-flex items-center gap-1 hover:text-slate-700">
            {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy'}
          </button>
          {message.tools?.length > 0 && <span title={message.tools.join(', ')}>Looked up {message.tools.length} source{message.tools.length === 1 ? '' : 's'} in your data</span>}
        </div>
      </div>
    </div>
  )
}

function Thinking() {
  return (
    <div className="flex gap-3" role="status" aria-label="The AI is thinking">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-50 text-violet-600" aria-hidden>
        <Sparkles size={15} className="animate-pulse" />
      </span>
      <div className="flex items-center gap-1 pt-2">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: `${i * 0.15}s` }} />
        ))}
        <span className="ml-2 text-xs text-slate-500">Checking your data...</span>
      </div>
    </div>
  )
}

function Welcome({ onPick, disabled }) {
  return (
    <div className="py-8 text-center sm:py-14">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
        <Sparkles size={24} aria-hidden />
      </span>
      <h2 className="mt-4 text-xl font-semibold text-slate-900">Ask anything about your business</h2>
      <p className="mt-1 text-sm text-slate-500">Sales, stock, demos, repairs, standby, warranties and AMCs: Hinglish, Hindi or English.</p>
      <div className="mx-auto mt-6 grid max-w-2xl gap-2 text-left sm:grid-cols-2">
        {SUGGESTIONS.map((s) => (
          <button key={s} type="button" disabled={disabled} onClick={() => onPick(s)} className="rounded-xl border px-4 py-3 text-sm text-slate-700 transition hover:border-slate-300 hover:bg-slate-50">
            {s}
          </button>
        ))}
      </div>
    </div>
  )
}

function SetupNotice() {
  return (
    <div className="mx-auto mt-10 max-w-lg rounded-xl border bg-amber-50 p-5 text-sm text-amber-900">
      <p className="flex items-center gap-2 font-semibold"><KeyRound size={16} aria-hidden /> The AI is not set up yet</p>
      <p className="mt-2">Put your Google Gemini API key in the backend <code className="rounded bg-white/60 px-1">.env</code> file, then clear the config cache:</p>
      <pre className="mt-2 overflow-x-auto rounded-lg bg-white/60 p-3 font-mono text-xs">{'GEMINI_API_KEY=your-key\nGEMINI_MODEL=gemini-2.5-flash'}</pre>
      <p className="mt-2">Get a key at aistudio.google.com (API keys). On the server run <code className="rounded bg-white/60 px-1">php artisan config:cache</code> after saving.</p>
    </div>
  )
}
