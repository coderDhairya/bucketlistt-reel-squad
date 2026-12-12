import { useState } from 'react'
import { ChevronLeft, MessageCircle, Search, SquarePen, X } from 'lucide-react'
import { recipients } from './recipients'

export default function MobileInbox({ messages, replies, onClose, onOpen }) {
  const [tab, setTab] = useState('Messages')
  const [composing, setComposing] = useState(false)
  const [query, setQuery] = useState('')
  const conversations = [recipients.find((person) => person.isBot), ...recipients.filter((person) => !person.isBot)]
  const visible = conversations.filter((person) => person.name.toLowerCase().includes(query.trim().toLowerCase()))

  function exitCompose() {
    setComposing(false)
    setQuery('')
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col md:hidden">
      <header className="flex h-14 shrink-0 items-center gap-2 px-3">
        <button aria-label={composing ? 'Back to inbox' : 'Back to reels'} onClick={composing ? exitCompose : onClose} className="grid size-10 place-items-center"><ChevronLeft /></button>
        <h2 className="flex-1 text-xl font-bold tracking-tight">{composing ? 'New message' : 'Messages'}</h2>
        {!composing && <button aria-label="New message" onClick={() => setComposing(true)} className="grid size-10 place-items-center"><SquarePen size={22} /></button>}
      </header>
      {composing ? (
        <label className="mx-4 mb-3 flex items-center gap-2 rounded-xl bg-neutral-100 px-3 py-2">
          <Search size={18} />
          <input autoFocus aria-label="Find a recipient" placeholder="Search people and groups" value={query} onChange={(e) => setQuery(e.target.value)} className="min-w-0 flex-1 bg-transparent outline-none" />
          {query && <button aria-label="Clear search" onClick={() => setQuery('')}><X size={16} /></button>}
        </label>
      ) : <>
        <div className="no-scrollbar flex shrink-0 gap-2 overflow-x-auto px-4 pt-2 pb-3">
          {recipients.filter((person) => person.note).map((person) => (
            <button key={person.name} onClick={() => onOpen(person)} className="relative flex w-[84px] shrink-0 flex-col items-center pt-7">
              <span className="absolute top-0 z-10 flex h-9 max-w-full items-center justify-center rounded-xl bg-white px-2 text-center text-[11px] leading-tight shadow-[0_2px_9px_#0002] after:absolute after:-bottom-1 after:left-6 after:size-2 after:rotate-45 after:bg-white">{person.note}</span>
              <img src={person.photo} alt="" className="size-16 rounded-full object-cover" />
              <span className="mt-1 text-xs">{person.name.split(' ')[0]}</span>
            </button>
          ))}
        </div>
        <div className="grid shrink-0 grid-cols-3 gap-1.5 px-4 py-2">
          {['Messages', 'Channels', 'Requests'].map((name) => (
            <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}
              className={`rounded-lg py-2 text-xs font-semibold ${tab === name ? 'bg-sky-100 text-sky-700' : 'bg-neutral-100'}`}>{name}</button>
          ))}
        </div>
      </>}
      <div className="min-h-0 flex-1 overflow-y-auto pb-4">
        {composing || tab === 'Messages' ? visible.map((person) => {
          const sent = replies[person.name]?.at(-1)
          const preview = person.isBot ? messages[0]?.expTitle || 'Official Adventure Bot' : sent ? 'You: ' + sent : person.preview
          const time = person.isBot ? (messages.length ? 'now' : 'Active now') : sent ? 'now' : person.time
          return (
            <button key={person.name} onClick={() => onOpen(person)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left active:bg-neutral-100">
              <img src={person.photo} alt="" className="size-14 shrink-0 rounded-full object-cover" />
              <span className="min-w-0 flex-1">
                <strong className="block truncate text-[15px] font-semibold">{person.name}</strong>
                <span className="flex items-baseline gap-1 text-[13px] text-neutral-500"><span className="truncate">{preview}</span><span className="shrink-0">· {time}</span></span>
              </span>
              {person.isBot && messages.some((m) => m.unread) && <span aria-label="Unread" className="size-2 rounded-full bg-sky-500" />}
              <MessageCircle aria-hidden="true" size={19} className="text-neutral-500" />
            </button>
          )
        }) : <p className="py-12 text-center text-sm text-neutral-500">{tab === 'Channels' ? 'No channels yet' : 'No message requests'}</p>}
        {composing && !visible.length && <p className="py-8 text-center text-sm text-neutral-500">No matching recipients</p>}
      </div>
    </div>
  )
}
