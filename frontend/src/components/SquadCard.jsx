import { useEffect, useState } from 'react'
import bucketlisttIcon from '../assets/bucketlistt-icon.png'
import { ArrowLeft, CheckCircle2, FastForward, Lock, Share2, ShieldCheck } from 'lucide-react'
import SeasonChart from './SeasonChart'

const AVATAR_COLORS = [
  'bg-rose-500',
  'bg-orange-500',
  'bg-amber-500',
  'bg-emerald-600',
  'bg-sky-600',
  'bg-violet-600',
]

function initials(name) {
  return name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function Avatar({ name, index }) {
  return (
    <span
      title={name}
      className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-white text-[11px] font-extrabold text-white ${
        AVATAR_COLORS[index % AVATAR_COLORS.length]
      }`}
    >
      {initials(name)}
    </span>
  )
}

export default function SquadCard({ squadId, onBack }) {
  const [data, setData] = useState(null)
  const [allExperiences, setAllExperiences] = useState([])
  const [friendName, setFriendName] = useState('')
  const [pickedHolidays, setPickedHolidays] = useState([])
  const [voteError, setVoteError] = useState('')
  const [voteSavedMsg, setVoteSavedMsg] = useState('')
  const [showWaModal, setShowWaModal] = useState(false)
  const [waMessage, setWaMessage] = useState('')
  const [loading, setLoading] = useState(true)

  function buildFunnyMessage(exp) {
    return `Bro we've been saying "next month pakka" since 2023 😭 Checked ${exp.title} on Bucketlistt (₹${exp.verified_price}/head, zero scam + safety insured) & pulled the next 4 holidays so nobody can give the "office/exam" excuse. Vote now before I replace you with strangers 👇`
  }

  async function loadSquad() {
    setLoading(true)
    const [sqResp, expResp] = await Promise.all([
      fetch(`/api/squad/${squadId}`),
      fetch('/api/experiences'),
    ])
    const sqJson = await sqResp.json()
    const expJson = await expResp.json()
    setData(sqJson)
    if (sqJson?.experience) {
      setWaMessage(buildFunnyMessage(sqJson.experience))
    }
    setAllExperiences(expJson.experiences || [])
    setLoading(false)
  }

  useEffect(() => {
    loadSquad()
  }, [squadId])

  if (loading || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] text-base font-semibold text-slate-600">
        Loading squad…
      </div>
    )
  }

  const { squad, experience, monthly_pricing, upcoming_holidays, candidates, votes, best_overlap } = data

  function toggleHoliday(hid) {
    setPickedHolidays((prev) =>
      prev.includes(hid) ? prev.filter((id) => id !== hid) : [...prev, hid]
    )
  }

  async function submitVote() {
    setVoteError('')
    setVoteSavedMsg('')
    if (!pickedHolidays.length) {
      setVoteError('Pick at least 1 date first.')
      return false
    }
    if (!friendName.trim()) {
      setVoteError('Enter your name before voting.')
      return false
    }
    const resp = await fetch(`/api/squad/${squadId}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ friend_name: friendName.trim(), holiday_ids: pickedHolidays }),
    })
    const updated = await resp.json()
    setData(updated)
    setVoteSavedMsg(`Vote saved for ${friendName.trim()}!`)
    return true
  }

  async function handleSendToSquad() {
    setVoteError('')
    const trimmed = friendName.trim()
    const hasVotesAlready = Object.keys(votes || {}).length > 0

    // If user entered name + dates, save their vote before opening WhatsApp share
    if (trimmed && pickedHolidays.length) {
      const ok = await submitVote()
      if (!ok) return
    } else if (!hasVotesAlready) {
      setVoteError('Pick a date and enter your name to share.')
      return
    }

    if (!waMessage) setWaMessage(buildFunnyMessage(experience))
    setShowWaModal(true)
  }

  async function confirmHub(expId) {
    const resp = await fetch(`/api/squad/${squadId}/confirm-hub`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ experience_id: expId }),
    })
    setData(await resp.json())
  }

  async function lockPlan(lockType) {
    const targetHol = best_overlap?.holiday_id || upcoming_holidays[0]?.id
    if (!targetHol) return
    const resp = await fetch(`/api/squad/${squadId}/lock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ holiday_id: targetHol, lock_type: lockType }),
    })
    setData(await resp.json())
  }

  async function simulateRevival() {
    const resp = await fetch(`/api/squad/${squadId}/simulate-revival`, { method: 'POST' })
    setData(await resp.json())
  }

  const hasSavedVotes = Object.keys(votes || {}).length > 0
  const hasDraftVote = pickedHolidays.length > 0 && friendName.trim().length > 0
  const canSendToSquad = hasSavedVotes || hasDraftVote
  const isLocked = squad.lock_status === 'locked'
  const priceLabel = `₹${experience.verified_price.toLocaleString('en-IN')}`

  const shareUrl = `${window.location.origin}/squad/${squadId}`
  const waText = encodeURIComponent(`${waMessage}\n\n${shareUrl}`)
  const voterNames = Object.keys(votes || {})

  return (
    <div className="min-h-screen bg-[#FAF8F5] pb-28 text-slate-900 lg:pb-10">
      {/* Top bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 lg:px-6">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          <span className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-[#FF4D3D]">
            <img src={bucketlisttIcon} alt="" className="h-6 w-6 rounded" />
            bucketlistt
          </span>
          <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" /> Insured
          </span>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl grid-cols-1 gap-4 px-4 py-4 lg:grid-cols-12 lg:gap-6 lg:px-6 lg:py-6">
        {/* Left column: hero + facts */}
        <div className="space-y-4 lg:col-span-6">
          <div className="relative overflow-hidden rounded-2xl shadow-sm">
            <img
              src={experience.image_url}
              alt={experience.title}
              className="h-56 w-full object-cover sm:h-72 lg:h-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
            <span className="absolute left-3.5 top-3.5 rounded-full bg-black/65 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
              {Math.round(squad.confidence * 100)}% match
            </span>
            <div className="absolute bottom-4 left-4 right-4 text-white">
              <p className="text-sm font-bold uppercase tracking-wide text-orange-200">
                {experience.hub}
              </p>
              <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">
                {experience.title}
              </h1>
            </div>
          </div>

          {squad.needs_disambiguation && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
              <p className="text-sm font-bold text-amber-900">Pick the exact hub:</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {(candidates.length ? candidates : allExperiences.slice(0, 3)).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => confirmHub(c.id)}
                    className={`rounded-full px-4 py-2 text-sm font-bold ${
                      c.id === experience.id
                        ? 'bg-amber-900 text-white'
                        : 'bg-white text-amber-900 ring-1 ring-amber-300'
                    }`}
                  >
                    {c.hub} · ₹{c.verified_price}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Standard facts card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-500">Per person</p>
                <p className="text-4xl font-extrabold text-slate-900">{priceLabel}</p>
              </div>
              {squad.claimed_price && squad.claimed_price !== experience.verified_price && (
                <p className="text-sm font-semibold text-rose-600 line-through">
                  Reel: ₹{squad.claimed_price}
                </p>
              )}
            </div>
            <p className="mt-3 text-base text-slate-700">✓ {experience.inclusions}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {experience.eligibility_rules.split('|').map((rule, i) => (
                <span
                  key={i}
                  className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700"
                >
                  {rule.trim()}
                </span>
              ))}
            </div>
          </div>

          <div className="hidden lg:block">
            <SeasonChart monthlyPricing={monthly_pricing} />
          </div>
        </div>

        {/* Right column: poll + lock */}
        <div className="space-y-4 lg:col-span-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Squad Vote</h2>
                <p className="text-sm text-slate-500">Tap every date you’re free</p>
              </div>
              <button
                type="button"
                onClick={simulateRevival}
                title="Simulate 30 days later revival"
                className="flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
              >
                <FastForward className="h-3.5 w-3.5" /> +30 days
              </button>
            </div>

            {best_overlap && (
              <div
                className={`mt-4 flex items-center justify-between rounded-xl px-4 py-3 text-base ${
                  best_overlap.threshold_met
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-orange-50 text-orange-800'
                }`}
              >
                <span className="font-bold">
                  {best_overlap.threshold_met ? 'Locked in: ' : 'Leading: '}
                  {best_overlap.label}
                </span>
                <span className="text-lg font-extrabold">
                  {best_overlap.count}/{best_overlap.total_voters}
                </span>
              </div>
            )}

            {/* Poll options */}
            <div className="mt-4 space-y-2.5">
              {upcoming_holidays.map((hol) => {
                const votersForHol = Object.entries(votes || {})
                  .filter(([, ids]) => ids.includes(hol.id))
                  .map(([name]) => name)
                const selected = pickedHolidays.includes(hol.id)

                return (
                  <button
                    key={hol.id}
                    type="button"
                    onClick={() => toggleHoliday(hol.id)}
                    className={`w-full rounded-2xl border-2 p-4 text-left transition ${
                      selected
                        ? 'border-[#FF4D3D] bg-[#FF4D3D]/5'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-lg font-extrabold text-slate-900">{hol.label}</p>
                        <p className="text-sm text-slate-500">{hol.date_range}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-extrabold text-slate-900">
                          ₹{hol.dynamic_price.toLocaleString('en-IN')}
                        </p>
                        <p className="text-xs font-bold text-emerald-700">
                          {hol.slots_left} slots left
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center -space-x-2">
                        {votersForHol.length ? (
                          votersForHol.slice(0, 5).map((name, i) => (
                            <Avatar key={name} name={name} index={i} />
                          ))
                        ) : (
                          <span className="text-sm text-slate-400">No votes yet</span>
                        )}
                        {votersForHol.length > 0 && (
                          <span className="ml-3 text-sm font-semibold text-slate-600">
                            {votersForHol.length} in
                          </span>
                        )}
                      </div>
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-extrabold ${
                          selected ? 'bg-[#FF4D3D] text-white' : 'bg-slate-100 text-slate-400'
                        }`}
                      >
                        {selected ? '✓' : ''}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Name + vote */}
            <div className="mt-4 flex gap-2">
              <input
                type="text"
                value={friendName}
                onChange={(e) => {
                  setFriendName(e.target.value)
                  setVoteError('')
                }}
                placeholder="Your name"
                className="flex-1 rounded-xl border border-slate-300 px-4 py-3 text-base focus:border-[#FF4D3D] focus:outline-none"
              />
              <button
                type="button"
                onClick={submitVote}
                className="rounded-xl bg-slate-900 px-5 py-3 text-base font-bold text-white hover:bg-slate-800"
              >
                Vote
              </button>
            </div>
            {voteError && <p className="mt-2 text-sm font-semibold text-rose-600">{voteError}</p>}
            {voteSavedMsg && !voteError && (
              <p className="mt-2 text-sm font-semibold text-emerald-700">✓ {voteSavedMsg}</p>
            )}
            {voterNames.length > 0 && (
              <p className="mt-3 text-sm text-slate-500">Squad so far: {voterNames.join(', ')}</p>
            )}

            {/* Primary CTA */}
            <div className="mt-5">
              {isLocked ? (
                <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 p-4 text-emerald-800">
                  <CheckCircle2 className="h-6 w-6 shrink-0" />
                  <p className="text-base font-extrabold">
                    Spot locked (
                    {squad.lock_type === 'date_open_pass' ? '90-day date-open pass' : '48h hold'})
                  </p>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => lockPlan('partial_hold')}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#FF4D3D] py-4 text-lg font-extrabold text-white shadow-md hover:bg-[#e8402f]"
                  >
                    <Lock className="h-5 w-5" /> I’m In — Lock My Spot ({priceLabel})
                  </button>
                  <button
                    type="button"
                    onClick={() => lockPlan('date_open_pass')}
                    className="mt-2 w-full rounded-full py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
                  >
                    Or ₹299 date-open pass
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="hidden lg:block">
            <button
              type="button"
              disabled={!canSendToSquad}
              onClick={handleSendToSquad}
              className={`flex w-full items-center justify-center gap-2 rounded-full py-4 text-lg font-extrabold shadow-md transition ${
                canSendToSquad
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'cursor-not-allowed bg-slate-200 text-slate-400 shadow-none'
              }`}
            >
              <Share2 className="h-5 w-5" />
              Share Back to WhatsApp
            </button>
          </div>

          <div className="lg:hidden">
            <SeasonChart monthlyPricing={monthly_pricing} />
          </div>
        </div>
      </main>

      {/* Mobile sticky share bar */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 p-3 backdrop-blur lg:hidden">
        {voteError && (
          <p className="mb-1.5 text-center text-sm font-semibold text-rose-600">{voteError}</p>
        )}
        <button
          type="button"
          disabled={!canSendToSquad}
          onClick={handleSendToSquad}
          className={`mx-auto flex w-full max-w-lg items-center justify-center gap-2 rounded-full py-3.5 text-base font-extrabold shadow-md transition ${
            canSendToSquad
              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
              : 'cursor-not-allowed bg-slate-200 text-slate-400 shadow-none'
          }`}
        >
          <Share2 className="h-5 w-5" />
          Share Back to WhatsApp
        </button>
      </div>

      {/* WhatsApp modal */}
      {showWaModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#ECE5DD] p-4 shadow-2xl">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-base font-bold text-slate-700">Share to WhatsApp</p>
              <button
                type="button"
                onClick={() => setWaMessage(buildFunnyMessage(experience))}
                className="text-xs font-bold text-emerald-700 hover:underline"
              >
                Reset
              </button>
            </div>
            <div className="overflow-hidden rounded-xl bg-[#DCF8C6] p-2.5 text-slate-900 shadow-sm">
              <div className="overflow-hidden rounded-lg bg-white">
                <img src={experience.image_url} alt="" className="h-28 w-full object-cover" />
                <div className="p-2.5">
                  <p className="text-sm font-extrabold">
                    {experience.title} · ₹{experience.verified_price}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-slate-400">bucketlistt.com</p>
                </div>
              </div>
              <textarea
                rows={4}
                value={waMessage}
                onChange={(e) => setWaMessage(e.target.value)}
                className="mt-2 w-full resize-none rounded-lg border border-emerald-300/80 bg-white/70 p-2 text-sm leading-relaxed text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
              <p className="mt-1 truncate text-xs text-slate-500">{shareUrl}</p>
            </div>
            <div className="mt-3 flex gap-2">
              <a
                href={`https://wa.me/?text=${waText}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 rounded-xl bg-emerald-600 py-3 text-center text-sm font-bold text-white"
              >
                Open WhatsApp →
              </a>
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(shareUrl).catch(() => {})}
                className="rounded-xl bg-white px-3 py-3 text-sm font-bold text-slate-700"
              >
                Copy
              </button>
              <button
                type="button"
                onClick={() => setShowWaModal(false)}
                className="rounded-xl bg-white px-3 py-3 text-sm font-bold text-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
