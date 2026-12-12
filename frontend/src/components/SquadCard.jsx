import AppLaunch from './AppLaunch'
import { useEffect, useState } from 'react'
import wordmark from '../assets/bucketlistt-wordmark.png'
import {
  Calendar,
  CheckCircle2,
  FastForward,
  Lock,
  Share2,
  ShieldCheck,
  Users,
} from 'lucide-react'
import SeasonChart from './SeasonChart'

export default function SquadCard({ squadId }) {
  const [data, setData] = useState(null)
  const [allExperiences, setAllExperiences] = useState([])
  const [friendName, setFriendName] = useState('')
  const [pickedHolidays, setPickedHolidays] = useState([])
  const [voteError, setVoteError] = useState('')
  const [voteSavedMsg, setVoteSavedMsg] = useState('')
  const [showWaModal, setShowWaModal] = useState(false)
  const [waMessage, setWaMessage] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)
  const [loading, setLoading] = useState(true)

  function buildFunnyMessage(exp) {
    return `Bro we've been saying "next month pakka" since 2023 😭 Checked ${exp.title} on Bucketlistt (₹${exp.verified_price}/head, zero scam + safety insured) & pulled the next 4 holidays so nobody can give the "office/exam" excuse. Vote now before I replace you with strangers 👇`
  }

  async function loadSquad() {
    setLoading(true)
    setLoadFailed(false)
    try {
      const [sqResp, expResp] = await Promise.all([
        fetch(`/api/squad/${squadId}`),
        fetch('/api/experiences'),
      ])
      if (!sqResp.ok || !expResp.ok) throw new Error('Trip unavailable')
      const sqJson = await sqResp.json()
      const expJson = await expResp.json()
      setData(sqJson)
      if (sqJson?.experience) {
        setWaMessage(buildFunnyMessage(sqJson.experience))
      }
      setAllExperiences(expJson.experiences || [])
    } catch {
      setLoadFailed(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSquad()
  }, [squadId])

  if (loading) return <AppLaunch />
  if (loadFailed || !data) {
    return (
      <main className="grid min-h-dvh place-content-center gap-3 bg-white text-center">
        <p role="alert">Couldn’t load this trip.</p>
        <button onClick={loadSquad} className="font-semibold text-sky-700">Try again</button>
      </main>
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
      setVoteError('Select at least 1 holiday first.')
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

    // If user entered name + holidays, save their vote before opening WhatsApp share
    if (trimmed && pickedHolidays.length) {
      const ok = await submitVote()
      if (!ok) return
    } else if (!hasVotesAlready) {
      setVoteError('Pick at least 1 holiday and enter your name before sending to squad.')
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

  const shareUrl = `${window.location.origin}/squad/${squadId}`
  const waText = encodeURIComponent(`${waMessage}\n\n${shareUrl}`)

  return (
    <div className="min-h-dvh overflow-x-clip bg-white pb-24 text-slate-900 lg:pb-10">
      {/* Top Bucketlistt Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 lg:px-6">
          <img src={wordmark} alt="Bucketlistt" width="156" height="38" className="h-auto w-32 sm:w-[156px]" />
          <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" /> Verified & Insured
          </span>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-4 py-4 lg:grid-cols-12 lg:gap-6 lg:px-6 lg:py-6">
        {/* Left Column on Desktop: Hero, Reality Card & 12-Month Graph */}
        <div className="min-w-0 space-y-4 lg:col-span-7">
          {/* Hero Photo + Match Pill */}
          <div className="trip-hero relative overflow-hidden rounded-2xl shadow-sm">
            <img
              src={experience.image_url}
              alt={experience.title}
              className="h-48 w-full object-cover sm:h-64 lg:h-72"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
            <div className="absolute left-3.5 top-3.5 flex items-center gap-1.5">
              <span className="rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
                Matched from Reel • {Math.round(squad.confidence * 100)}%
              </span>
            </div>
            <div className="absolute bottom-3.5 left-4 right-4 text-white">
              <p className="text-xs font-semibold uppercase tracking-wider text-orange-200">
                {experience.hub} • {experience.category}
              </p>
              <h1 className="text-xl font-extrabold leading-tight sm:text-2xl">
                {experience.title}
              </h1>
            </div>
          </div>

        {/* 1-Tap Hub Disambiguation if Reel lacked clear hub */}
        {squad.needs_disambiguation && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3">
            <p className="text-xs font-bold text-amber-900">
              Confirm exact hub (Reel didn’t tag location):
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(candidates.length ? candidates : allExperiences.slice(0, 3)).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => confirmHub(c.id)}
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    c.id === experience.id
                      ? 'bg-amber-900 text-white'
                      : 'bg-white text-amber-900 ring-1 ring-amber-300'
                  }`}
                >
                  {c.hub} (₹{c.verified_price})
                </button>
              ))}
            </div>
          </div>
        )}

          {/* "What the Reel Hides" Verified Reality Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Verified Reality (What the Reel Hides)
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-slate-900">
                    ₹{experience.verified_price.toLocaleString('en-IN')}
                  </span>
                  <span className="text-xs text-slate-500">/ person</span>
                  {squad.claimed_price && squad.claimed_price !== experience.verified_price && (
                    <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 line-through">
                      Reel said ₹{squad.claimed_price}
                    </span>
                  )}
                </div>
              </div>
              {experience.gopro_addon > 0 && (
                <span className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">
                  GoPro +₹{experience.gopro_addon}
                </span>
              )}
            </div>
            <p className="mt-1.5 text-xs text-slate-600">✓ {experience.inclusions}</p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {experience.eligibility_rules.split('|').map((rule, i) => (
                <span
                  key={i}
                  className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-700"
                >
                  {rule.trim()}
                </span>
              ))}
            </div>
          </div>

          {/* 12-Month Seasonality & Price Graph (Desktop Left Column) */}
          <div className="hidden lg:block">
            <SeasonChart monthlyPricing={monthly_pricing} />
          </div>
        </div>

        {/* Right Column on Desktop: Next 4 Holidays Poll, Lock & Send to Squad */}
        <div className="min-w-0 space-y-4 lg:col-span-5">
          {/* Current Date + 4 Upcoming Holidays Poll */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-1.5 text-xl font-bold tracking-tight text-slate-900">
                <Calendar className="h-5 w-5 text-[#FF4D3D]" />
                Holiday poll
              </h3>
              <p className="text-sm text-slate-600">
                From {squad.current_reference_date} • Pick all dates you’re free
              </p>
            </div>
            <button
              type="button"
              onClick={simulateRevival}
              className="flex shrink-0 items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
              title="Simulate 30 days later revival"
            >
              <FastForward className="h-3 w-3" /> +30 Days
            </button>
          </div>

          {/* Live Overlap Banner */}
          {best_overlap && (
            <div
              className={`mb-3 flex items-center justify-between rounded-xl px-3 py-2 text-sm ${
                best_overlap.threshold_met
                  ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                  : 'bg-orange-50 text-orange-800'
              }`}
            >
              <span className="font-bold">
                {best_overlap.threshold_met ? '✅ Overlap Reached: ' : '🔥 Leading Window: '}
                {best_overlap.label}
              </span>
              <span className="font-extrabold">
                {best_overlap.count}/{best_overlap.total_voters} In
              </span>
            </div>
          )}

          {/* 4 Holiday Cards */}
          <div className="space-y-3">
            {upcoming_holidays.map((hol) => {
              const votersForHol = Object.entries(votes)
                .filter(([, ids]) => ids.includes(hol.id))
                .map(([name]) => name)
              const selected = pickedHolidays.includes(hol.id)

              return (
                <button
                  key={hol.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleHoliday(hol.id)}
                  className={`w-full rounded-xl border p-3 text-left transition-colors motion-safe:active:scale-[0.99] ${
                    selected
                      ? 'border-[#FF4D3D] bg-[#FF4D3D]/5'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-base font-bold leading-snug text-slate-900">{hol.label}</p>
                      <p className="text-sm text-slate-500">
                        {hol.date_range} •{' '}
                        <span className="font-semibold text-slate-700">{hol.tag}</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold leading-snug tabular-nums text-slate-900">
                        ₹{hol.dynamic_price.toLocaleString('en-IN')}
                      </p>
                      <p className="text-xs font-semibold text-emerald-700">
                        {hol.slots_left} OkGhumo slots
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {votersForHol.length ? votersForHol.join(', ') : 'No votes yet'}
                    </span>
                    <span className="font-bold text-[#FF4D3D]">{selected ? 'Selected ✓' : 'Select'}</span>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Friend Vote Input */}
          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={friendName}
              onChange={(e) => {
                setFriendName(e.target.value)
                setVoteError('')
              }}
              aria-label="Your name"
              placeholder="Enter your name"
              className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#FF4D3D] focus:outline-none"
            />
            <button
              type="button"
              onClick={submitVote}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800"
            >
              Vote In
            </button>
          </div>
          {voteError && <p className="mt-2 text-xs font-semibold text-rose-600">{voteError}</p>}
          {voteSavedMsg && !voteError && (
            <p className="mt-2 text-xs font-semibold text-emerald-700">✓ {voteSavedMsg}</p>
          )}
        </div>

        {/* Policy-Safe Commitment Lock */}
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
          {squad.lock_status === 'locked' ? (
            <div className="flex items-center gap-2 text-emerald-700">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <div>
                <p className="text-xs font-extrabold">
                  Squad Window Locked ({squad.lock_type === 'date_open_pass' ? '90-Day Date-Open Pass' : '48h Partial Payment Hold'})!
                </p>
                <p className="text-[11px] text-slate-600">
                  Synced with OkGhumo & Razorpay partial-payment T&C.
                </p>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-xs font-bold text-slate-900">Lock Squad Before Slots Fill</p>
              <p className="mb-2.5 text-[11px] text-slate-500">
                Uses Bucketlistt’s Razorpay partial-payment T&C (zero operator blocking).
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => lockPlan('partial_hold')}
                  className="flex items-center justify-center gap-1 rounded-xl bg-[#FF4D3D] py-2.5 text-[11px] font-bold text-white"
                >
                  <Lock className="h-3.5 w-3.5" /> 20% Hold (48h)
                </button>
                <button
                  type="button"
                  onClick={() => lockPlan('date_open_pass')}
                  className="rounded-xl border border-slate-300 bg-slate-50 py-2.5 text-[11px] font-bold text-slate-800"
                >
                  ₹299 Date-Open Pass
                </button>
              </div>
            </div>
          )}
        </div>

          {/* Mobile/Tablet 12-Month Seasonality & Price Graph */}
          <div className="lg:hidden">
            <SeasonChart monthlyPricing={monthly_pricing} />
          </div>

          {/* Desktop Send to Squad CTA */}
          {voteError && (
            <p className="hidden rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600 lg:block">
              {voteError}
            </p>
          )}
          <button
            type="button"
            disabled={!canSendToSquad}
            onClick={handleSendToSquad}
            className={`hidden w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-extrabold shadow-md transition lg:flex ${
              canSendToSquad
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'cursor-not-allowed bg-slate-200 text-slate-400 shadow-none'
            }`}
          >
            <Share2 className="h-4 w-4" />
            {canSendToSquad ? 'Send to Squad' : 'Select Holiday & Name to Send'}
          </button>
        </div>
      </main>

      {/* Mobile / Tablet Sticky Bottom Share to WhatsApp */}
      <div className="fixed bottom-0 inset-x-0 z-20 flex flex-col gap-1.5 border-t border-slate-200 bg-white/95 p-3 backdrop-blur lg:hidden">
        {voteError && (
          <p className="text-center text-[11px] font-semibold text-rose-600">{voteError}</p>
        )}
        <button
          type="button"
          disabled={!canSendToSquad}
          onClick={handleSendToSquad}
          className={`mx-auto flex w-full max-w-lg items-center justify-center gap-2 rounded-full py-3 text-xs font-extrabold shadow-md transition ${
            canSendToSquad
              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
              : 'cursor-not-allowed bg-slate-200 text-slate-400 shadow-none'
          }`}
        >
          <Share2 className="h-4 w-4" />
          {canSendToSquad ? 'Send to Squad' : 'Select Holiday & Name to Send'}
        </button>
      </div>

      {/* WhatsApp Send Modal */}
      {showWaModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/35 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-4 shadow-2xl">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-bold text-slate-700">Send to WhatsApp Squad</p>
              <button
                type="button"
                onClick={() => setWaMessage(buildFunnyMessage(experience))}
                className="text-[10px] font-bold text-emerald-700 hover:underline"
              >
                Reset default
              </button>
            </div>
            <div className="overflow-hidden rounded-xl bg-[#DCF8C6] p-2.5 text-slate-900 shadow-sm">
              <div className="overflow-hidden rounded-lg bg-white">
                <img src={experience.image_url} alt="" className="h-28 w-full object-cover" />
                <div className="p-2">
                  <p className="text-xs font-extrabold">{experience.title} • ₹{experience.verified_price}</p>
                  <p className="text-[10px] text-slate-500">{experience.eligibility_rules}</p>
                  <p className="mt-0.5 text-[10px] font-semibold text-slate-400">bucketlistt.com</p>
                </div>
              </div>
              <textarea
                rows={4}
                value={waMessage}
                onChange={(e) => setWaMessage(e.target.value)}
                className="mt-2 w-full resize-none rounded-lg border border-emerald-300/80 bg-white/70 p-2 text-xs leading-relaxed text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
              <p className="mt-1 text-[10px] text-slate-500">
                Link included: <span className="font-semibold text-slate-700">{shareUrl}</span>
              </p>
              <p className="mt-0.5 text-[10px] font-semibold text-emerald-800">
                Saved votes visible on link: {Object.keys(votes || {}).join(', ')}
              </p>
            </div>
            <div className="mt-3 flex gap-2">
              <a
                href={`https://wa.me/?text=${waText}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-center text-xs font-bold text-white"
              >
                Open WhatsApp →
              </a>
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(shareUrl).catch(() => {})}
                className="rounded-xl bg-white px-3 py-2.5 text-xs font-bold text-slate-700"
              >
                Copy Link
              </button>
              <button
                type="button"
                onClick={() => setShowWaModal(false)}
                className="rounded-xl bg-white px-3 py-2.5 text-xs font-bold text-slate-700"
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
