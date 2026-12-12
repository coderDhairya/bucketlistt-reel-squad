import AppLaunch from './AppLaunch'
import { useEffect, useState } from 'react'
import wordmark from '../assets/bucketlistt-wordmark.png'
import {
  Calendar,
  ExternalLink,
  Share2,
  ShieldCheck,
} from 'lucide-react'
import SeasonChart from './SeasonChart'
import { trackEvent, withTeamTag } from '../lib/tracking'

const CHIP_PALETTES = [
  { badge: 'bg-[#FF4D3D] text-white', pill: 'bg-orange-50 text-orange-950 ring-orange-200' },
  { badge: 'bg-sky-600 text-white', pill: 'bg-sky-50 text-sky-950 ring-sky-200' },
  { badge: 'bg-emerald-600 text-white', pill: 'bg-emerald-50 text-emerald-950 ring-emerald-200' },
  { badge: 'bg-violet-600 text-white', pill: 'bg-violet-50 text-violet-950 ring-violet-200' },
  { badge: 'bg-amber-600 text-white', pill: 'bg-amber-50 text-amber-950 ring-amber-200' },
  { badge: 'bg-pink-600 text-white', pill: 'bg-pink-50 text-pink-950 ring-pink-200' },
]

function chipPaletteFor(name) {
  let hash = 0
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  }
  return CHIP_PALETTES[hash % CHIP_PALETTES.length]
}

const BOOKING_URLS = {
  'rk-bungee': 'https://www.bucketlistt.com/rishikesh/himalayan-bungee/extreme-highest-bungee-117m-with-video',
  'rk-rafting-36': 'https://www.bucketlistt.com/rishikesh/river-rafting',
  'rk-rafting-16': 'https://www.bucketlistt.com/rishikesh/river-rafting/12-km-river-rafting-with-video',
  'rk-rafting-70': 'https://www.bucketlistt.com/rishikesh/river-rafting',
}

const SAFE_MILESTONES = {
  'rk-bungee': '2,00,000+ Safe Jumps',
  'jc-bungee': '25,000+ Safe Jumps',
  'rk-rafting-36': '50,000+ Safe Trips',
  'rk-rafting-16': '50,000+ Safe Trips',
  'rk-rafting-70': '12,000+ Safe Trips',
  'jawai-safari': '10,000+ Safe Safaris',
  'ranthambore-safari': '15,000+ Safe Safaris',
  'tehri-watersports': '15,000+ Safe Rides',
}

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
    // Count each browser's first open of a squad link once (approximate unique opens)
    try {
      const key = `bl_viewed_${squadId}`
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, '1')
        trackEvent('squad_view', squadId)
      }
    } catch {
      trackEvent('squad_view', squadId)
    }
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
    if (!pickedHolidays.length) return
    const trimmed = friendName.trim()

    // If user entered name + holidays, save their vote before opening WhatsApp share
    if (trimmed) {
      const ok = await submitVote()
      if (!ok) return
    } else if (!hasSavedVotes) {
      setVoteError('Enter your name above before sending to squad.')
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

  const voterCount = Object.values(votes || {}).filter((ids) => Array.isArray(ids) && ids.length > 0).length
  const hasSavedVotes = voterCount > 0
  const canSendToSquad = pickedHolidays.length > 0
  const canBookTrip = voterCount >= 2
  const bookingUrl = withTeamTag(BOOKING_URLS[experience.id] || 'https://www.bucketlistt.com/', squadId)
  const safeMilestone = SAFE_MILESTONES[experience.id] || '10,000+ Safe Experiences'

  const shareUrl = `${window.location.origin}/squad/${squadId}`
  const waText = encodeURIComponent(`${waMessage}\n\n${shareUrl}`)

  return (
    <div className="min-h-dvh overflow-x-clip bg-[#FAF8F6] pb-24 text-slate-900 lg:pb-10">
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
          {/* Hero Video / Photo + Match Pill */}
          <div className="trip-hero relative overflow-hidden rounded-2xl shadow-sm">
            <img
              src={experience.image_url}
              alt={experience.title}
              className="h-48 w-full object-cover sm:h-64 lg:h-72"
            />
            {squad.reel_video_url && (
              <video
                src={squad.reel_video_url}
                autoPlay
                loop
                muted
                playsInline
                onError={(e) => {
                  e.currentTarget.style.display = 'none'
                }}
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
            <div className="pointer-events-none absolute left-3.5 top-3.5 flex items-center gap-1.5">
              <span className="rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
                {squad.reel_creator ? `From ${squad.reel_creator}'s Reel` : 'From Reel'}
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

        {/* 1-Tap Hub Disambiguation or Similar-Trip Fallback */}
        {(squad.needs_disambiguation || squad.is_unmatched) && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5">
            <p className="text-xs font-bold text-amber-900">
              {squad.is_unmatched
                ? 'Couldn’t identify the exact trip from this Reel — pick a similar Bucketlistt option:'
                : 'Confirm exact hub (Reel didn’t tag location):'}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(candidates.length ? candidates : allExperiences.slice(0, 4)).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => confirmHub(c.id)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    c.id === experience.id
                      ? 'bg-amber-900 text-white'
                      : 'bg-white text-amber-900 ring-1 ring-amber-300 hover:bg-amber-100'
                  }`}
                >
                  {squad.is_unmatched
                    ? `${c.title} • ₹${c.verified_price.toLocaleString('en-IN')}`
                    : `${c.hub} (₹${c.verified_price.toLocaleString('en-IN')})`}
                </button>
              ))}
            </div>
          </div>
        )}

          {/* "Know Before You Go" Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Know Before You Go
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-slate-900">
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
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                <ShieldCheck className="h-3 w-3" /> {safeMilestone}
              </span>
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
          <div className="mb-3">
            <h3 className="flex items-center gap-1.5 text-xl font-bold tracking-tight text-slate-900">
              <Calendar className="h-5 w-5 text-[#FF4D3D]" />
              Holiday poll
            </h3>
            <p className="text-sm text-slate-600">
              Pick all dates you’re free
            </p>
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
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[17px] font-bold leading-snug text-slate-900">{hol.label}</p>
                      <p className="text-xs text-slate-500">
                        <span className="whitespace-nowrap">{hol.date_range}</span> •{' '}
                        <span className="whitespace-nowrap font-semibold text-slate-700">{hol.tag}</span>
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[17px] font-bold leading-snug tabular-nums text-slate-900">
                        ₹{hol.dynamic_price.toLocaleString('en-IN')}
                      </p>
                      <p className="text-[11px] font-semibold text-emerald-700">
                        {hol.slots_left} spots left{' '}
                        <span className="ml-1 font-bold text-[#FF4D3D]">
                          · {selected ? 'Selected ✓' : 'Select'}
                        </span>
                      </p>
                    </div>
                  </div>
                  {votersForHol.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {votersForHol.map((voter) => {
                        const palette = chipPaletteFor(voter)
                        return (
                          <span
                            key={voter}
                            className={`inline-flex items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-2 text-[11px] font-semibold ring-1 ${palette.pill}`}
                          >
                            <span
                              className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold uppercase ${palette.badge}`}
                            >
                              {voter.trim()[0] || '?'}
                            </span>
                            {voter}
                          </span>
                        )
                      })}
                    </div>
                  )}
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

          {/* Mobile/Tablet 12-Month Seasonality & Price Graph */}
          <div className="lg:hidden">
            <SeasonChart monthlyPricing={monthly_pricing} />
          </div>

          {/* Desktop Focused CTA & Progress Flow */}
          {voteError && (
            <p className="hidden rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600 lg:block">
              {voteError}
            </p>
          )}
          <div className="hidden space-y-1.5 lg:block">
            <button
              type="button"
              disabled={!canSendToSquad}
              onClick={handleSendToSquad}
              className={`flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-extrabold transition ${
                canSendToSquad
                  ? 'cursor-pointer bg-emerald-600 text-white shadow-md hover:bg-emerald-700'
                  : 'cursor-not-allowed bg-slate-200 text-slate-400'
              }`}
            >
              <Share2 className="h-4 w-4" />
              Send to Squad
            </button>
            {!canSendToSquad && (
              <p className="text-center text-[11px] font-medium text-slate-500">
                Select at least 1 holiday option above to send
              </p>
            )}
          </div>

          {canBookTrip ? (
            <a
              href={bookingUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => trackEvent('book_click', squadId)}
              className="hidden w-full items-center justify-center gap-2 rounded-full bg-[#FF4D3D] py-3.5 text-sm font-extrabold text-white shadow-md transition hover:bg-[#e84233] lg:flex"
            >
              <ExternalLink className="h-4 w-4" />
              Book the Trip ({voterCount} Going) →
            </a>
          ) : voterCount === 1 ? (
            <div className="hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-xs lg:block">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">1 / 2 Friends Going</span>
                <span className="font-bold text-[#FF4D3D]">1 more unlocks Book Trip</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full w-1/2 rounded-full bg-[#FF4D3D] transition-all" />
              </div>
            </div>
          ) : null}
        </div>
      </main>

      {/* Mobile / Tablet Sticky Bottom CTAs */}
      <div className="fixed bottom-0 inset-x-0 z-20 flex flex-col gap-1.5 border-t border-slate-200 bg-white/95 p-3 backdrop-blur lg:hidden">
        {voteError && (
          <p className="text-center text-[11px] font-semibold text-rose-600">{voteError}</p>
        )}
        <div className="mx-auto flex w-full max-w-lg items-center gap-2">
          <button
            type="button"
            disabled={!canSendToSquad}
            onClick={handleSendToSquad}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-3 text-xs font-extrabold transition ${
              canSendToSquad
                ? 'cursor-pointer bg-emerald-600 text-white shadow-md hover:bg-emerald-700'
                : 'cursor-not-allowed bg-slate-200 text-slate-400'
            }`}
          >
            <Share2 className="h-3.5 w-3.5" />
            Send to Squad
          </button>

          {canBookTrip ? (
            <a
              href={bookingUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => trackEvent('book_click', squadId)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#FF4D3D] py-3 text-xs font-extrabold text-white shadow-md hover:bg-[#e84233]"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Book Trip →
            </a>
          ) : voterCount === 1 ? (
            <div className="flex flex-col justify-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[10px] font-semibold text-slate-600">
              <span>1/2 Going</span>
              <div className="mt-1 h-1.5 w-16 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full w-1/2 rounded-full bg-[#FF4D3D]" />
              </div>
            </div>
          ) : null}
        </div>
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
                onClick={() => trackEvent('share_whatsapp', squadId)}
                className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-center text-xs font-bold text-white"
              >
                Open WhatsApp →
              </a>
              <button
                type="button"
                onClick={() => {
                  trackEvent('share_copy', squadId)
                  navigator.clipboard?.writeText(shareUrl).catch(() => {})
                }}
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
