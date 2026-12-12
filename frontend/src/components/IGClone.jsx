import { useEffect, useRef, useState } from 'react'
import bucketlisttIcon from '../assets/bucketlistt-icon.png'
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Heart,
  Home,
  Instagram,
  LayoutGrid,
  Link2,
  Mail,
  Menu,
  MessageCircle,
  MoreHorizontal,
  Play,
  Plus,
  Repeat2,
  Search,
  Send,
  Sparkles,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'

const IG_GRADIENT = 'bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF]'

export default function IGClone({ reels, onExtracted }) {
  const feedRef = useRef(null)
  const itemRefs = useRef([])
  const videoRefs = useRef({})

  const [activeIdx, setActiveIdx] = useState(0)
  const [activeNav, setActiveNav] = useState('reels')
  const [muted, setMuted] = useState(true)
  const [pausedMap, setPausedMap] = useState({})
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [morePopoverOpen, setMorePopoverOpen] = useState(false)
  const [shareReel, setShareReel] = useState(null)
  const [commentsReel, setCommentsReel] = useState(null)
  const [commentDraft, setCommentDraft] = useState('')
  const [customComments, setCustomComments] = useState({})
  const [reposted, setReposted] = useState({})
  const [urlModalOpen, setUrlModalOpen] = useState(false)
  const [dmModalOpen, setDmModalOpen] = useState(false)
  const [urlInput, setUrlInput] = useState('')
  const [extracting, setExtracting] = useState(false)
  const [statusLog, setStatusLog] = useState([])
  const [error, setError] = useState('')
  const [liked, setLiked] = useState({})
  const [saved, setSaved] = useState({})
  const [following, setFollowing] = useState({})
  const [dmToast, setDmToast] = useState('')
  const [dmMessages, setDmMessages] = useState([])
  const [dmBanner, setDmBanner] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [shareSearch, setShareSearch] = useState('')

  const filteredReels = searchTerm.trim()
    ? reels.filter((r) =>
        `${r.title} ${r.caption} ${r.creator}`.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : reels

  const currentReel = filteredReels[activeIdx] || filteredReels[0]

  useEffect(() => {
    const root = feedRef.current
    if (!root || !filteredReels.length) return

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const i = Number(entry.target.dataset.index)
          const vid = videoRefs.current[i]
          if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
            setActiveIdx(i)
            if (vid && !pausedMap[i]) vid.play().catch(() => {})
          } else if (vid) {
            vid.pause()
          }
        })
      },
      { root, threshold: [0.65] }
    )

    itemRefs.current.forEach((el) => {
      if (el) observer.observe(el)
    })

    return () => observer.disconnect()
  }, [filteredReels.length, pausedMap])

  function scrollToReel(index) {
    const bounded = Math.max(0, Math.min(filteredReels.length - 1, index))
    const target = itemRefs.current[bounded]
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  function togglePlayPause(index) {
    const vid = videoRefs.current[index]
    if (!vid) return
    if (vid.paused) {
      vid.play().catch(() => {})
      setPausedMap((p) => ({ ...p, [index]: false }))
    } else {
      vid.pause()
      setPausedMap((p) => ({ ...p, [index]: true }))
    }
  }

  async function runExtraction(payload) {
    setError('')
    setExtracting(true)
    setStatusLog(['Connecting to Bucketlistt AI pipeline...'])
    try {
      const resp = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await resp.json()
      if (!resp.ok) {
        setError(data.detail || 'Extraction failed')
        setExtracting(false)
        return
      }
      setStatusLog([
        ...data.steps.map((s) => s.detail),
        `Engine: ${data.ai_mode} • Confidence ${Math.round(data.confidence * 100)}%`,
      ])
      setTimeout(() => {
        setExtracting(false)
        setShareReel(null)
        setUrlModalOpen(false)
        setDmModalOpen(false)
        onExtracted(data.squad_id)
      }, 650)
    } catch {
      setError('Backend unreachable. Make sure FastAPI is running.')
      setExtracting(false)
    }
  }

  async function handleDmBucketlistt(targetReel) {
    if (!targetReel) return
    setError('')
    setExtracting(true)
    setStatusLog(['Sending Reel to @bucketlistt DM...'])
    try {
      const resp = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reel_id: targetReel.id, source_channel: 'ig_dm_bot' }),
      })
      const data = await resp.json()
      if (!resp.ok) {
        setError(data.detail || 'Could not send DM')
        setExtracting(false)
        return
      }
      const sqResp = await fetch(`/api/squad/${data.squad_id}`)
      const sqData = await sqResp.json()
      const exp = sqData.experience
      const newMsg = {
        id: data.squad_id,
        reelTitle: targetReel.title,
        thumbUrl: targetReel.thumb_url,
        squadId: data.squad_id,
        expTitle: exp?.title || targetReel.title,
        price: exp?.verified_price || 0,
        eligibility: exp?.eligibility_rules || '',
        unread: true,
      }
      setDmMessages((prev) => [newMsg, ...prev])
      setExtracting(false)
      setShareReel(null)
      setDmBanner(newMsg)
      setTimeout(() => {
        setDmBanner((curr) => (curr?.id === newMsg.id ? null : curr))
      }, 6000)
    } catch {
      setError('Backend unreachable. Make sure FastAPI is running.')
      setExtracting(false)
    }
  }

  function openMessagesInbox() {
    setDmBanner(null)
    setDmMessages((prev) => prev.map((m) => ({ ...m, unread: false })))
    setDmModalOpen(true)
  }

  const unreadDmCount = dmMessages.filter((m) => m.unread).length

  function handleNavClick(key) {
    setActiveNav(key)
    setMobileMenuOpen(false)
    if (key === 'create') {
      setError('')
      setUrlModalOpen(true)
    } else if (key === 'messages') {
      openMessagesInbox()
    } else if (key === 'search') {
      setSearchOpen((prev) => !prev)
    } else if (key === 'reels' || key === 'home') {
      setSearchOpen(false)
      scrollToReel(0)
    }
  }

  const railItems = [
    { key: 'home', label: 'Home', icon: Home },
    { key: 'reels', label: 'Reels', icon: Clapperboard },
    { key: 'messages', label: 'Messages', icon: Send, badge: unreadDmCount > 0 ? String(unreadDmCount) : null },
    { key: 'search', label: 'Search', icon: Search },
    { key: 'notifications', label: 'Notifications', icon: Heart },
    { key: 'create', label: 'Test URL', icon: Plus },
    { key: 'profile', label: 'Profile', icon: User },
  ]

  if (!reels.length) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#000000] text-sm font-semibold text-[#A8A8A8]">
        Loading Instagram Reels...
      </div>
    )
  }

  return (
    <div className="relative flex h-screen w-full overflow-hidden bg-[#000000] text-[#F5F5F5]">
      {/* Narrow Instagram Icon Sidebar (Tablet + Desktop) */}
      <aside className="z-20 hidden w-[72px] shrink-0 flex-col items-center justify-between border-r border-[#262626] bg-[#000000] py-6 md:flex">
        <button
          type="button"
          onClick={() => handleNavClick('reels')}
          className="rounded-xl p-2.5 text-white transition hover:bg-[#181818]"
          title="Instagram"
        >
          <Instagram className="h-6 w-6" />
        </button>

        <nav className="flex flex-col items-center gap-2">
          {railItems.map((item) => {
            const Icon = item.icon
            const isActive = activeNav === item.key
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNavClick(item.key)}
                title={item.label}
                className={`relative flex h-12 w-12 items-center justify-center rounded-xl transition hover:bg-[#181818] ${
                  isActive ? 'text-white' : 'text-[#A8A8A8] hover:text-white'
                }`}
              >
                <Icon className={`h-6 w-6 ${isActive ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
                {item.badge && (
                  <span className="absolute right-1.5 top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF3040] px-1 text-[10px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="relative flex flex-col items-center gap-2">
          {morePopoverOpen && (
            <div className="absolute bottom-2 left-16 z-30 w-60 rounded-2xl border border-[#262626] bg-[#262626] p-1.5 shadow-2xl">
              <button
                type="button"
                onClick={() => {
                  setMorePopoverOpen(false)
                  setUrlModalOpen(true)
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-white hover:bg-[#363636]"
              >
                <Link2 className="h-4 w-4 text-[#0095F6]" /> Paste Live URL (yt-dlp)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMorePopoverOpen(false)
                  setDmModalOpen(true)
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-white hover:bg-[#363636]"
              >
                <Send className="h-4 w-4 text-[#DD2A7B]" /> DM @bucketlistt Bot
              </button>
              <button
                type="button"
                onClick={() => {
                  setMorePopoverOpen(false)
                  if (currentReel) setShareReel(currentReel)
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-[#FF4D3D] hover:bg-[#363636]"
              >
                <Sparkles className="h-4 w-4" /> Send Reel to Bucketlistt
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMorePopoverOpen((p) => !p)}
            title="Menu"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[#F5F5F5] transition hover:bg-[#181818]"
          >
            <Menu className="h-6 w-6" />
          </button>
          <button
            type="button"
            onClick={() => setUrlModalOpen(true)}
            title="Tools & Apps"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[#A8A8A8] transition hover:bg-[#181818] hover:text-white"
          >
            <LayoutGrid className="h-5 w-5" />
          </button>
        </div>
      </aside>

      {/* Main Responsive Stage */}
      <main className="relative flex flex-1 flex-col overflow-hidden bg-[#000000]">
        {/* Mobile Top Bar (< md) */}
        <div className="flex w-full items-center justify-between border-b border-[#262626] bg-[#000000] px-4 py-2.5 md:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-1 text-white hover:bg-[#181818]"
              aria-label="Open Menu"
            >
              <Menu className="h-6 w-6" />
            </button>
            <span className="text-lg font-extrabold tracking-tight text-white">Instagram</span>
            <span className="rounded-full bg-[#262626] px-2 py-0.5 text-[10px] font-semibold text-[#A8A8A8]">
              Reels {activeIdx + 1}/{filteredReels.length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen((p) => !p)}
              className="rounded-full bg-[#181818] p-2 text-white"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setError('')
                setUrlModalOpen(true)
              }}
              className="flex items-center gap-1 rounded-full bg-[#262626] px-2.5 py-1.5 text-[11px] font-semibold text-white"
            >
              <Link2 className="h-3.5 w-3.5 text-[#0095F6]" /> URL
            </button>
          </div>
        </div>

        {/* Search Filter Bar */}
        {searchOpen && (
          <div className="z-20 mx-auto w-full max-w-[420px] border-b border-[#262626] bg-[#121212] px-3 py-2">
            <div className="flex items-center gap-2 rounded-xl bg-[#262626] px-3 py-1.5">
              <Search className="h-4 w-4 text-[#A8A8A8]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search Reels (Rishikesh, Bungee, Goa)..."
                className="w-full bg-transparent text-xs text-white placeholder-[#A8A8A8] focus:outline-none"
              />
              {searchTerm && (
                <button type="button" onClick={() => setSearchTerm('')} className="text-[#A8A8A8]">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Center Workspace: Bottom-Left Info (md+) + Center 9:16 Video + Right Action Column (md+) */}
        <div className="relative flex flex-1 items-center justify-center overflow-hidden px-0 md:px-6 md:py-4">
          {/* Tablet / Desktop Bottom-Left Creator & Caption Block (Matches Screenshot) */}
          {currentReel && (
            <div className="hidden md:flex flex-col justify-end self-end pb-4 pr-4 w-[200px] lg:w-[260px] shrink-0">
              <div className="mb-2 flex items-center gap-2">
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full p-[1.5px] ${IG_GRADIENT}`}>
                  <div className="flex h-full w-full items-center justify-center rounded-full bg-[#000000] text-xs font-bold text-white">
                    {currentReel.creator[1]?.toUpperCase()}
                  </div>
                </div>
                <span className="truncate text-sm font-semibold text-white">
                  {currentReel.creator.replace('@', '')}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setFollowing((p) => ({ ...p, [currentReel.creator]: !p[currentReel.creator] }))
                  }
                  className="text-xs font-semibold text-[#0095F6] hover:text-white"
                >
                  {following[currentReel.creator] ? 'Following' : 'Follow'}
                </button>
              </div>
              <p className="text-xs font-medium text-[#F5F5F5]">{currentReel.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-[#A8A8A8] line-clamp-3">
                {currentReel.caption}
              </p>
            </div>
          )}

          {/* Center Vertical Snap-Scroll 9:16 Reels Column */}
          <div
            ref={feedRef}
            className="no-scrollbar h-full w-full max-w-[420px] snap-y snap-mandatory overflow-y-scroll bg-[#000000] md:h-[calc(100vh-36px)] md:max-h-[820px] md:w-auto md:aspect-[9/16] md:rounded-xl md:ring-1 md:ring-[#262626]"
          >
            {filteredReels.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-[#A8A8A8]">
                <p>No Reels matched “{searchTerm}”</p>
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="rounded-lg bg-[#0095F6] px-3 py-1.5 font-semibold text-white"
                >
                  Show all 10 Reels
                </button>
              </div>
            ) : (
              filteredReels.map((reel, i) => (
                <section
                  key={reel.id}
                  data-index={i}
                  ref={(el) => {
                    itemRefs.current[i] = el
                  }}
                  className="relative h-full w-full shrink-0 snap-start overflow-hidden bg-[#121212]"
                >
                  <div
                    onClick={() => togglePlayPause(i)}
                    className="relative h-full w-full cursor-pointer"
                  >
                    <img
                      src={reel.thumb_url}
                      alt={reel.title}
                      className="animate-reel-bg h-full w-full object-cover opacity-90"
                    />
                    <video
                      ref={(el) => {
                        videoRefs.current[i] = el
                      }}
                      src={reel.video_url}
                      loop
                      muted={muted}
                      playsInline
                      preload="metadata"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                      }}
                      className="absolute inset-0 h-full w-full object-cover"
                    />

                    {/* Subtle vignette only on mobile where caption overlaps */}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/20 md:from-black/35 md:to-transparent" />

                    {/* Center Play indicator when paused */}
                    {pausedMap[i] && (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-black/55 backdrop-blur-xs">
                          <Play className="ml-1 h-8 w-8 fill-white text-white" />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Bottom-Right Mute Button inside Video (Matches Screenshot) */}
                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    className="absolute bottom-4 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur hover:bg-black/80"
                    title={muted ? 'Unmute' : 'Mute'}
                  >
                    {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>

                  {/* Mobile-Only Overlaid Action Bar & Caption (< md) */}
                  <div className="absolute bottom-16 right-3 z-10 flex flex-col items-center gap-4 md:hidden">
                    <button
                      type="button"
                      onClick={() => setLiked((p) => ({ ...p, [reel.id]: !p[reel.id] }))}
                      className="flex flex-col items-center gap-1"
                    >
                      <Heart
                        className={`h-7 w-7 ${
                          liked[reel.id] ? 'fill-[#FF3040] text-[#FF3040]' : 'text-white'
                        }`}
                      />
                      <span className="text-[11px] font-medium text-white">{reel.likes}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCommentsReel(reel)}
                      className="flex flex-col items-center gap-1"
                    >
                      <MessageCircle className="h-7 w-7 text-white" />
                      <span className="text-[11px] font-medium text-white">{reel.comments_count}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setError('')
                        setShareReel(reel)
                      }}
                      className="flex flex-col items-center gap-1"
                    >
                      <Send className="h-7 w-7 text-white" />
                      <span className="text-[11px] font-medium text-white">33.3K</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSaved((p) => ({ ...p, [reel.id]: !p[reel.id] }))}
                    >
                      <Bookmark
                        className={`h-6 w-6 ${saved[reel.id] ? 'fill-white text-white' : 'text-white'}`}
                      />
                    </button>
                  </div>

                  <div className="absolute inset-x-0 bottom-0 z-10 p-4 pr-16 md:hidden">
                    <div className="mb-1 flex items-center gap-2">
                      <span className="text-sm font-bold text-white">{reel.creator}</span>
                      <span className="text-xs font-semibold text-[#0095F6]">Follow</span>
                    </div>
                    <p className="text-xs font-semibold text-white">{reel.title}</p>
                    <p className="mt-0.5 text-[11px] text-white/80 line-clamp-2">{reel.caption}</p>
                  </div>
                </section>
              ))
            )}
          </div>

          {/* Tablet / Desktop Right Action Column OUTSIDE Video (Matches Screenshot) */}
          {currentReel && (
            <div className="hidden md:flex flex-col items-center justify-end self-end pb-3 pl-4 gap-4 shrink-0">
              <button
                type="button"
                onClick={() => setLiked((p) => ({ ...p, [currentReel.id]: !p[currentReel.id] }))}
                className="flex flex-col items-center gap-1 text-white hover:opacity-80"
              >
                <Heart
                  className={`h-6 w-6 ${
                    liked[currentReel.id] ? 'fill-[#FF3040] text-[#FF3040]' : 'text-[#F5F5F5]'
                  }`}
                />
                <span className="text-[11px] font-medium text-[#A8A8A8]">{currentReel.likes}</span>
              </button>

              <button
                type="button"
                onClick={() => setCommentsReel(currentReel)}
                className="flex flex-col items-center gap-1 text-[#F5F5F5] hover:opacity-80"
              >
                <MessageCircle className="h-6 w-6" />
                <span className="text-[11px] font-medium text-[#A8A8A8]">
                  {currentReel.comments_count}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setReposted((p) => ({ ...p, [currentReel.id]: !p[currentReel.id] }))}
                className={`flex flex-col items-center gap-1 hover:opacity-80 ${
                  reposted[currentReel.id] ? 'text-emerald-400' : 'text-[#F5F5F5]'
                }`}
                title="Repost"
              >
                <Repeat2 className="h-6 w-6" />
                <span className="text-[11px] font-medium text-[#A8A8A8]">
                  {reposted[currentReel.id] ? '404' : '403'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setError('')
                  setShareReel(currentReel)
                }}
                className="flex flex-col items-center gap-1 text-white transition hover:scale-105"
                title="Share to Bucketlistt or WhatsApp"
              >
                <Send className="h-6 w-6 text-white" />
                <span className="text-[11px] font-medium text-[#A8A8A8]">33.3K</span>
              </button>

              <button
                type="button"
                onClick={() => setSaved((p) => ({ ...p, [currentReel.id]: !p[currentReel.id] }))}
                className="text-[#F5F5F5] hover:opacity-80"
              >
                <Bookmark
                  className={`h-6 w-6 ${saved[currentReel.id] ? 'fill-white text-white' : ''}`}
                />
              </button>

              <button
                type="button"
                onClick={() => setSaved((p) => ({ ...p, [currentReel.id]: !p[currentReel.id] }))}
                className="text-[#A8A8A8] hover:text-white"
              >
                <MoreHorizontal className="h-5 w-5" />
              </button>

              <img
                src={currentReel.thumb_url}
                alt="Audio"
                className="h-7 w-7 rounded-md border border-[#363636] object-cover"
              />
            </div>
          )}

          {/* Far-Right Up/Down Scroll Chevrons (Tablet + Desktop) */}
          <div className="absolute right-5 top-1/2 hidden -translate-y-1/2 flex-col gap-3 md:flex">
            <button
              type="button"
              onClick={() => scrollToReel(activeIdx - 1)}
              disabled={activeIdx === 0}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[#262626] bg-[#181818] text-white shadow-lg transition hover:bg-[#262626] disabled:opacity-25"
              title="Previous Reel"
            >
              <ChevronUp className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollToReel(activeIdx + 1)}
              disabled={activeIdx >= filteredReels.length - 1}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[#262626] bg-[#181818] text-white shadow-lg transition hover:bg-[#262626] disabled:opacity-25"
              title="Next Reel"
            >
              <ChevronDown className="h-5 w-5" />
            </button>
          </div>

          {/* Floating Bottom-Right Messages Pill (Matches Screenshot!) */}
          <button
            type="button"
            onClick={openMessagesInbox}
            className="absolute bottom-5 right-6 hidden items-center gap-3 rounded-full border border-[#262626] bg-[#181818] px-4 py-2.5 text-sm font-semibold text-white shadow-xl transition hover:bg-[#262626] md:flex"
          >
            <div className="relative">
              <Send className="h-4 w-4 text-white" />
              {unreadDmCount > 0 && (
                <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF3040] px-1 text-[9px] font-bold text-white">
                  {unreadDmCount}
                </span>
              )}
            </div>
            <span>Messages</span>
            <div className="flex -space-x-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#181818] bg-[#E4432C] text-[11px] font-extrabold text-white">
                b
              </span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#181818] bg-sky-600 text-[9px] font-bold">
                A
              </span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#181818] bg-pink-600 text-[9px] font-bold">
                D
              </span>
            </div>
          </button>
        </div>

        {/* Instagram DM Notification Popup Banner */}
        {dmBanner && (
          <button
            type="button"
            onClick={openMessagesInbox}
            className="fixed right-4 top-4 z-50 flex max-w-xs items-center gap-3 rounded-2xl border border-[#363636] bg-[#181818]/95 p-3 text-left text-white shadow-2xl backdrop-blur transition hover:bg-[#262626]"
          >
            <img
              src={bucketlisttIcon}
              alt="@bucketlistt"
              className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-[#FF4D3D]"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white">
                @bucketlistt <span className="font-normal text-[#A8A8A8]">• just now</span>
              </p>
              <p className="truncate text-[11px] text-[#E5E5E5]">
                Verified {dmBanner.expTitle} — Tap to check trip details →
              </p>
            </div>
          </button>
        )}

        {/* Mobile Bottom Instagram Nav Bar (< md) */}
        <nav className="flex w-full items-center justify-around border-t border-[#262626] bg-[#000000] py-2.5 md:hidden">
          <button type="button" onClick={() => handleNavClick('home')} className="p-1 text-white">
            <Home className={`h-6 w-6 ${activeNav === 'home' ? 'stroke-[2.5]' : 'text-[#A8A8A8]'}`} />
          </button>
          <button type="button" onClick={() => handleNavClick('search')} className="p-1 text-white">
            <Search className={`h-6 w-6 ${activeNav === 'search' ? 'stroke-[2.5]' : 'text-[#A8A8A8]'}`} />
          </button>
          <button type="button" onClick={() => handleNavClick('create')} className="p-1 text-white">
            <Plus className="h-6 w-6 text-[#A8A8A8]" />
          </button>
          <button type="button" onClick={() => handleNavClick('reels')} className="p-1 text-white">
            <Clapperboard
              className={`h-6 w-6 ${activeNav === 'reels' ? 'stroke-[2.5] text-white' : 'text-[#A8A8A8]'}`}
            />
          </button>
          <button type="button" onClick={() => handleNavClick('messages')} className="relative p-1 text-white">
            <Send className="h-6 w-6 text-[#A8A8A8]" />
            {unreadDmCount > 0 && (
              <span className="absolute -right-1 -top-0.5 rounded-full bg-[#FF3040] px-1 text-[9px] font-bold">
                {unreadDmCount}
              </span>
            )}
          </button>
        </nav>
      </main>

      {/* Mobile Slide-Out Instagram Menu Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex bg-black/75 backdrop-blur-xs md:hidden">
          <div className="flex h-full w-64 flex-col justify-between border-r border-[#262626] bg-[#000000] p-4">
            <div>
              <div className="mb-6 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Instagram className="h-6 w-6 text-white" />
                  <span className="text-lg font-extrabold text-white">Instagram</span>
                </div>
                <button type="button" onClick={() => setMobileMenuOpen(false)} className="text-[#A8A8A8]">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="space-y-1">
                {railItems.map((item) => {
                  const Icon = item.icon
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleNavClick(item.key)}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm ${
                        activeNav === item.key ? 'bg-[#181818] font-bold text-white' : 'text-[#F5F5F5]'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="h-5 w-5" />
                        {item.label}
                      </span>
                      {item.badge && (
                        <span className="rounded-full bg-[#FF3040] px-1.5 text-[10px] font-bold">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
            <p className="text-[11px] text-[#A8A8A8]">Scroll vertically through 10 Reels</p>
          </div>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Instagram Comments Modal (Separate from Share) */}
      {commentsReel && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/65 backdrop-blur-[1px] sm:items-center sm:p-4"
          onClick={() => setCommentsReel(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[390px] overflow-hidden rounded-t-2xl border border-[#262626] bg-[#181818] text-white shadow-2xl sm:rounded-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#262626] px-4 py-3">
              <span className="w-6" />
              <span className="text-sm font-bold">Comments</span>
              <button
                type="button"
                onClick={() => setCommentsReel(null)}
                className="rounded-full p-1 text-[#A8A8A8] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[280px] space-y-3 overflow-y-auto p-4">
              {[...commentsReel.sample_comments, ...(customComments[commentsReel.id] || [])].map(
                (text, ci) => (
                  <div key={ci} className="flex items-start gap-2.5 text-xs">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#262626] text-[10px] font-bold text-[#F5F5F5]">
                      U{ci + 1}
                    </div>
                    <div>
                      <span className="font-semibold text-white">traveler_{ci + 1} </span>
                      <span className="text-[#E5E5E5]">{text}</span>
                    </div>
                  </div>
                )
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!commentDraft.trim()) return
                setCustomComments((prev) => ({
                  ...prev,
                  [commentsReel.id]: [...(prev[commentsReel.id] || []), commentDraft.trim()],
                }))
                setCommentDraft('')
              }}
              className="flex items-center gap-2 border-t border-[#262626] px-4 py-3"
            >
              <input
                type="text"
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                placeholder="Add a comment..."
                className="flex-1 bg-transparent text-xs text-white placeholder-[#A8A8A8] focus:outline-none"
              />
              <button
                type="submit"
                className="text-xs font-bold text-[#0095F6] disabled:opacity-40"
                disabled={!commentDraft.trim()}
              >
                Post
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Instagram Share Modal (Compact, Clean Layout Matching Reference) */}
      {shareReel && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
          onClick={() => !extracting && setShareReel(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[390px] overflow-hidden rounded-t-2xl bg-white text-slate-900 shadow-2xl sm:rounded-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3">
              <button
                type="button"
                onClick={() => {
                  setShareReel(null)
                  setShareSearch('')
                }}
                className="rounded-full p-1 text-slate-900 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
              <span className="text-sm font-bold text-slate-900">Share</span>
              <span className="w-7" />
            </div>

            {/* Search Input */}
            <div className="px-4 pb-3">
              <div className="flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2">
                <Search className="h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={shareSearch}
                  onChange={(e) => setShareSearch(e.target.value)}
                  placeholder="Search"
                  className="w-full bg-transparent text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
                />
              </div>
            </div>

            {(dmToast || extracting || error) && (
              <div className="mx-4 mb-2 rounded-xl bg-slate-100 px-3 py-2 text-xs">
                {extracting ? (
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-[#FF4D3D]">
                      <Sparkles className="h-3.5 w-3.5 animate-spin" />
                      Bucketlistt AI Grounding...
                    </div>
                    {statusLog.map((line, li) => (
                      <p key={li} className="text-[11px] text-slate-600">
                        ✓ {line}
                      </p>
                    ))}
                  </div>
                ) : error ? (
                  <p className="font-medium text-rose-600">{error}</p>
                ) : (
                  <p className="font-semibold text-emerald-700">{dmToast}</p>
                )}
              </div>
            )}

            {/* 4-Column Friends & Groups Grid */}
            <div className="grid max-h-[280px] grid-cols-4 gap-x-2 gap-y-4 overflow-y-auto px-4 pb-4">
              {[
                { name: '@bucketlistt', isBot: true },
                { name: 'Rishikesh Gang', init: 'RG', bg: 'bg-amber-600' },
                { name: 'Aarav', init: 'A', bg: 'bg-sky-600' },
                { name: 'Diya', init: 'D', bg: 'bg-pink-600' },
                { name: 'Office Squad', init: 'OS', bg: 'bg-indigo-600' },
                { name: 'Kabir', init: 'K', bg: 'bg-emerald-600' },
                { name: 'Hostel 4', init: 'H4', bg: 'bg-violet-600' },
                { name: 'Priya', init: 'P', bg: 'bg-rose-500' },
                { name: 'Rohan', init: 'R', bg: 'bg-teal-600' },
                { name: 'Trek Club', init: 'TC', bg: 'bg-orange-600' },
                { name: 'Weekend Crew', init: 'WC', bg: 'bg-cyan-700' },
                { name: 'Sanskriti', init: 'S', bg: 'bg-fuchsia-600' },
              ]
                .filter((c) => c.name.toLowerCase().includes(shareSearch.toLowerCase()))
                .map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() =>
                      c.isBot
                        ? handleDmBucketlistt(shareReel)
                        : runExtraction({ reel_id: shareReel.id, source_channel: 'ig_dm_group' })
                    }
                    className="flex flex-col items-center gap-1.5 text-center group"
                  >
                    {c.isBot ? (
                      <img
                        src={bucketlisttIcon}
                        alt="@bucketlistt"
                        className="h-14 w-14 rounded-full border border-slate-200 object-cover transition group-hover:scale-105"
                      />
                    ) : (
                      <div
                        className={`flex h-14 w-14 items-center justify-center rounded-full ${c.bg} text-xs font-bold text-white transition group-hover:scale-105`}
                      >
                        {c.init}
                      </div>
                    )}
                    <span className="w-full truncate text-[11px] leading-tight text-slate-800">
                      {c.name}
                    </span>
                  </button>
                ))}
            </div>

            {/* Bottom Share Apps Strip (Matches Screenshot) */}
            <div className="flex items-center justify-between gap-2 overflow-x-auto border-t border-slate-200 px-4 py-3">
              <button
                type="button"
                onClick={() => runExtraction({ reel_id: shareReel.id, source_channel: 'app_share' })}
                className="flex shrink-0 flex-col items-center gap-1"
              >
                <img
                  src={bucketlisttIcon}
                  alt="bucketlistt"
                  className="h-10 w-10 rounded-full border border-slate-200 object-cover"
                />
                <span className="text-[10px] font-semibold text-slate-800">Bucketlistt</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(window.location.href).catch(() => {})
                  setDmToast('Link copied!')
                }}
                className="flex shrink-0 flex-col items-center gap-1"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-800 hover:bg-slate-200">
                  <Link2 className="h-4 w-4" />
                </div>
                <span className="text-[10px] text-slate-700">Copy link</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDmToast('Converting Reel into a WhatsApp Squad Poll...')
                  runExtraction({ reel_id: shareReel.id, source_channel: 'whatsapp_share' })
                }}
                className="flex shrink-0 flex-col items-center gap-1"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-800 hover:bg-slate-200">
                  <svg viewBox="0 0 32 32" className="h-5 w-5 fill-[#25D366]" aria-hidden="true">
                    <path d="M16 3C8.82 3 3 8.82 3 16c0 2.3.6 4.54 1.74 6.51L3 29l6.68-1.71A12.94 12.94 0 0 0 16 29c7.18 0 13-5.82 13-13S23.18 3 16 3zm7.48 18.23c-.31.88-1.82 1.68-2.52 1.78-.65.1-1.47.14-2.38-.15-.55-.17-1.26-.41-2.16-.8-3.8-1.64-6.28-5.47-6.47-5.73-.19-.26-1.55-2.06-1.55-3.93 0-1.87.98-2.79 1.33-3.17.35-.38.76-.48 1.01-.48h.73c.23 0 .55-.09.86.66.31.76 1.06 2.61 1.15 2.8.09.19.16.41.03.66-.13.26-.19.41-.38.64-.19.22-.4.5-.57.67-.19.19-.39.4-.17.78.22.38.99 1.63 2.13 2.64 1.46 1.3 2.7 1.7 3.08 1.89.38.19.6.16.82-.1.22-.25.95-1.11 1.2-1.49.25-.38.51-.31.86-.19.35.13 2.22 1.05 2.6 1.24.38.19.63.28.73.44.09.16.09.92-.22 1.8z" />
                  </svg>
                </div>
                <span className="text-[10px] text-slate-700">WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => handleDmBucketlistt(shareReel)}
                className="flex shrink-0 flex-col items-center gap-1"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-800 hover:bg-slate-200">
                  <MessageCircle className="h-4 w-4" />
                </div>
                <span className="text-[10px] text-slate-700">Messenger</span>
              </button>

              <button
                type="button"
                onClick={() => setDmToast('Email share link copied!')}
                className="flex shrink-0 flex-col items-center gap-1"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-800 hover:bg-slate-200">
                  <Mail className="h-4 w-4" />
                </div>
                <span className="text-[10px] text-slate-700">Email</span>
              </button>

              <button
                type="button"
                onClick={() => setDmToast('Shared to X!')}
                className="flex shrink-0 flex-col items-center gap-1"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-xs font-extrabold text-slate-900 hover:bg-slate-200">
                  𝕏
                </div>
                <span className="text-[10px] text-slate-700">X</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* @bucketlistt IG DM Modal */}
      {dmModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-[#262626] bg-[#181818] p-4 text-white shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-[#262626] pb-2.5">
              <div className="flex items-center gap-2">
                <img
                  src={bucketlisttIcon}
                  alt="@bucketlistt"
                  className="h-8 w-8 rounded-full object-cover"
                />
                <div>
                  <p className="text-xs font-bold">@bucketlistt</p>
                  <p className="text-[10px] text-emerald-400">Official Adventure Bot • Active now</p>
                </div>
              </div>
              <button type="button" onClick={() => setDmModalOpen(false)} className="text-[#A8A8A8]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[320px] space-y-3 overflow-y-auto rounded-xl bg-[#000000] p-3 text-xs">
              <div className="max-w-[85%] rounded-2xl bg-[#262626] px-3 py-2 text-[#F5F5F5]">
                DM me any adventure Reel and I’ll verify real OkGhumo prices, safety rules & upcoming holidays for your squad!
              </div>

              {dmMessages.map((msg) => (
                <div key={msg.id} className="space-y-2 border-t border-[#262626] pt-2.5">
                  <div className="ml-auto max-w-[85%] rounded-2xl bg-[#3797F0] px-3 py-2 text-white">
                    Shared Reel: <span className="font-semibold">{msg.reelTitle}</span>
                  </div>
                  <div className="max-w-[92%] overflow-hidden rounded-2xl border border-[#363636] bg-[#181818]">
                    <div className="p-3">
                      <p className="text-[11px] font-bold text-[#FF4D3D]">
                        ✓ Verified on Bucketlistt
                      </p>
                      <p className="mt-0.5 text-xs font-extrabold text-white">
                        {msg.expTitle} • ₹{msg.price.toLocaleString('en-IN')}
                      </p>
                      <p className="mt-0.5 text-[10px] text-[#A8A8A8]">{msg.eligibility}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setDmModalOpen(false)
                          onExtracted(msg.squadId)
                        }}
                        className="mt-2.5 w-full rounded-xl bg-[#FF4D3D] py-2 text-center text-xs font-bold text-white hover:bg-[#e84233]"
                      >
                        Check Your Trip Details →
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              disabled={extracting}
              onClick={() => handleDmBucketlistt(currentReel)}
              className="mt-3 w-full rounded-xl bg-[#0095F6] py-2.5 text-xs font-bold text-white hover:bg-[#1877F2] disabled:opacity-50"
            >
              {extracting ? 'Sending to @bucketlistt...' : `Send "${currentReel?.title}" to @bucketlistt →`}
            </button>
          </div>
        </div>
      )}

      {/* Live yt-dlp URL Modal */}
      {urlModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-[#262626] bg-[#181818] p-4 text-white shadow-2xl">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-bold">Test Live Video URL (yt-dlp)</h3>
              <button type="button" onClick={() => setUrlModalOpen(false)} className="text-[#A8A8A8]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-3 text-xs text-[#A8A8A8]">
              Paste any public YouTube Short or video URL to extract and match against Bucketlistt’s DB.
            </p>
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://youtube.com/shorts/..."
              className="w-full rounded-xl border border-[#363636] bg-[#000000] px-3 py-2 text-xs text-white placeholder-[#A8A8A8] focus:border-[#0095F6] focus:outline-none"
            />
            {error && <p className="mt-2 text-xs text-[#FF3040]">{error}</p>}
            <button
              type="button"
              disabled={extracting || !urlInput.trim()}
              onClick={() =>
                runExtraction({
                  external_url: urlInput.trim(),
                  source_channel: 'ytdlp_live_url',
                })
              }
              className="mt-3 w-full rounded-xl bg-[#0095F6] py-2.5 text-xs font-bold text-white disabled:opacity-50"
            >
              {extracting ? 'Extracting via yt-dlp...' : 'Extract & Match DB'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
