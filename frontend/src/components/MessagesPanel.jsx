import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Send, X } from 'lucide-react'
import MobileInbox from './MobileInbox'
import { recipients } from './recipients'
import icon from '/bucketlistt-icon.svg?url'

export default function MessagesPanel({ view, messages, busy, error, onSend, onThread, onContact, onReply, sampleReplies, onBack, onClose, onTrip }) {
  const [expanded, setExpanded] = useState(false)
  const [draft, setDraft] = useState('')
  const scrollArea = useRef(null)
  const inThread = view === 'thread'
  const contact = recipients.find((person) => person.name === view)
  const inbox = view === 'inbox'
  const latest = messages[0]

  useEffect(() => {
    if (scrollArea.current) scrollArea.current.scrollTop = scrollArea.current.scrollHeight
  }, [messages, view, sampleReplies, expanded])

  useEffect(() => { setDraft('') }, [view])

  async function sendMessage(event) {
    event.preventDefault()
    if (!draft.trim() || busy) return
    if (contact) {
      onReply(contact.name, draft.trim())
      setDraft('')
      return
    }
    if (await onSend(null, draft.trim())) setDraft('')
  }

  return (
    <section aria-label={contact ? contact.name : inThread ? 'Bucketlistt direct messages' : 'Messages inbox'}
      onKeyDown={(event) => { if (event.key === 'Escape') onClose() }}
      className={`fixed inset-x-0 top-0 bottom-12 z-30 flex flex-col overflow-hidden bg-white text-neutral-950 shadow-2xl md:inset-auto md:right-6 md:bottom-4 md:rounded-2xl md:border md:border-neutral-200 md:bg-white md:text-neutral-950 ${expanded ? 'md:h-[min(720px,90dvh)] md:w-[540px]' : 'md:h-[min(540px,85dvh)] md:w-[360px]'}`}>
      {inbox && <MobileInbox messages={messages} replies={sampleReplies} onClose={onClose}
        onOpen={(person) => person.isBot ? onThread() : onContact(person.name)} />}
      <header className={`${inbox ? 'hidden md:flex' : 'flex'} h-16 shrink-0 items-center gap-3 border-b border-neutral-200 px-4`}>
        {!inbox && <>
          <button aria-label="Back to messages" onClick={onBack}><ChevronLeft /></button>
          <img src={contact?.photo || icon} alt="" className="size-9 rounded-full" />
        </>}
        <h2 className="flex-1 font-bold">{contact?.name || (inThread ? '@bucketlistt' : 'Messages')}</h2>
        <button className="hidden md:block" aria-label={expanded ? 'Reduce chat' : 'Expand chat'} onClick={() => setExpanded(!expanded)}>
          {expanded ? <Minimize2 size={19} /> : <Maximize2 size={19} />}
        </button>
        <button aria-label="Close messages" onClick={onClose}><X /></button>
      </header>

      {!inbox ? <>
        <div ref={scrollArea} className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
          {contact ? <>
            <p className="w-fit max-w-[82%] rounded-2xl rounded-bl-sm bg-neutral-100 px-4 py-2 text-sm">{contact.preview}</p>
            {(sampleReplies[contact.name] || []).map((message, i) => <p key={i} className="ml-auto w-fit max-w-[82%] break-words rounded-2xl rounded-br-sm bg-indigo-600 px-4 py-2 text-sm text-white">{message}</p>)}
          </> : <>
          {[...messages].reverse().map((msg) => (
            <div key={msg.id} className="space-y-3">
              <p className="text-center text-xs text-neutral-500">{new Date(msg.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
              <div className="ml-auto w-fit max-w-[78%] overflow-hidden rounded-2xl rounded-br-sm bg-indigo-600 text-white">
                {msg.thumbUrl && <img src={msg.thumbUrl} alt="" className="h-32 w-full object-cover" />}
                <p className="px-3 py-2 text-sm">{msg.reelTitle}</p>
              </div>
              <article className="w-64 max-w-[86%] overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50">
                {msg.tripImage && <img src={msg.tripImage} alt="" className="aspect-[1.91/1] w-full object-cover" />}
                <div className="px-3 py-2.5">
                  <h3 className="text-sm font-semibold">{msg.expTitle}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-600">₹{msg.price.toLocaleString('en-IN')} per person{msg.eligibility && ` · ${msg.eligibility}`}</p>
                </div>
                <a href={`/squad/${encodeURIComponent(msg.squadId)}`}
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                    event.preventDefault()
                    onTrip(msg.squadId)
                  }}
                  className="block border-t border-neutral-200 py-3 text-center text-sm font-semibold text-sky-700 hover:bg-neutral-100">
                  View trip details
                </a>
              </article>
            </div>
          ))}
          </>}
        </div>
        <footer className="shrink-0 space-y-2 p-3">
          {error && <p role="alert" className="text-xs text-red-500">{error}</p>}
          {busy && <p role="status" className="text-xs">Finding trip details…</p>}
          <form onSubmit={sendMessage} className="flex items-center gap-2 rounded-full border border-neutral-300 px-4 py-2 md:border-neutral-300">
            <input aria-label={contact ? `Message ${contact.name}` : 'Message Bucketlistt'} placeholder="Message…" value={draft} disabled={busy}
              onChange={(event) => setDraft(event.target.value)} className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
            <button aria-label="Send message" disabled={busy || !draft.trim()} className="text-indigo-500 disabled:text-neutral-400"><Send size={18} /></button>
          </form>
        </footer>
      </> : (
        <button onClick={onThread} className="hidden md:flex items-center gap-3 px-4 py-5 text-left hover:bg-neutral-50">
          <img src={icon} alt="" className="size-12 rounded-full" />
          <span className="min-w-0 flex-1"><strong className="block text-sm">@bucketlistt</strong>
            <span className="block truncate text-xs opacity-70">{latest?.expTitle || 'Official Adventure Bot · Active now'}</span>
          </span>
          {messages.some((msg) => msg.unread) && <span aria-label="Unread messages" className="size-2 rounded-full bg-blue-500" />}
          <ChevronRight size={18} />
        </button>
      )}
    </section>
  )
}
