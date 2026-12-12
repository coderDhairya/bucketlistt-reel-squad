import AppLaunch from './AppLaunch'
import { useEffect, useRef, useState } from 'react'
import { recipients } from './recipients'
import ReelsIcon from './ReelsIcon'
import MessagesPanel from './MessagesPanel'
import bucketlisttIcon from '/bucketlistt-icon.svg?url'
import {
  Bookmark,
  CircleFadingPlus,
  Share,
  ChevronDown,
  ChevronUp,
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
  const [feedMode, setFeedMode] = useState('reels')
  const [morePopoverOpen, setMorePopoverOpen] = useState(false)
  const [shareReel, setShareReel] = useState(null)
  const [reposted, setReposted] = useState({})
  const [urlModalOpen, setUrlModalOpen] = useState(false)
  const [dmView, setDmView] = useState(null)
  const [urlInput, setUrlInput] = useState('')
  const [extracting, setExtracting] = useState(false)
  const [launching, setLaunching] = useState(false)
  const [error, setError] = useState('')
  const [liked, setLiked] = useState({})
  const [saved, setSaved] = useState({})
  const [following, setFollowing] = useState({})
  const [dmToast, setDmToast] = useState('')
  const [sampleReplies, setSampleReplies] = useState({})
  const [dmMessages, setDmMessages] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [shareSearch, setShareSearch] = useState('')

  const [storyReels, setStoryReels] = useState({})

  function openShare(reel) {
    setError('')
    setDmToast('')
    setShareSearch('')
    setDmView(null)
    setShareReel(reel)
  }

  async function shareLink(useShareMenu) {
    try {
      if (useShareMenu && navigator.share) {
        await navigator.share({ title: shareReel.title, url: window.location.href })
      } else {
        await navigator.clipboard.writeText(window.location.href)
        setDmToast('Link copied!')
      }
    } catch (err) {
      if (err.name !== 'AbortError') setError('Unable to share the link.')
    }
  }

  const filteredReels = reels.filter((reel) => {
    if (feedMode === 'friends' && !following[reel.creator]) return false
    if (feedMode === 'saved' && !saved[reel.id]) return false
    return `${reel.title} ${reel.caption} ${reel.creator}`.toLowerCase().includes(searchTerm.trim().toLowerCase())
  })
  const feedIds = JSON.stringify(filteredReels.map((reel) => reel.id))

  function selectFeed(mode) {
    setFeedMode(mode)
    setSearchTerm('')
    setSearchOpen(false)
    setActiveIdx(0)
    setPausedMap({})
    if (feedRef.current) feedRef.current.scrollTop = 0
  }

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
  }, [feedIds, pausedMap])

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
    if (extracting) return
    setError('')
    setExtracting(true)
    setLaunching(true)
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
      onExtracted(data.squad_id)
    } catch {
      setError('Backend unreachable. Make sure FastAPI is running.')
    } finally {
      setLaunching(false)
      setExtracting(false)
    }
  }

  async function handleDmBucketlistt(targetReel, caption) {
    if (extracting || (!targetReel && !caption)) return false
    setError('')
    setExtracting(true)
    try {
      const resp = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reel_id: targetReel?.id, custom_caption: caption, source_channel: 'ig_dm_bot' }),
      })
      const data = await resp.json()
      if (!resp.ok) {
        setError(data.detail || 'Could not send DM')
        setExtracting(false)
        return
      }
      const sqResp = await fetch(`/api/squad/${data.squad_id}`)
      if (!sqResp.ok) throw new Error('Could not load trip details')
      const sqData = await sqResp.json()
      const exp = sqData.experience
      const newMsg = {
        id: data.squad_id,
        reelTitle: targetReel?.title || caption,
        thumbUrl: targetReel?.thumb_url,
        sentAt: Date.now(),
        squadId: data.squad_id,
        tripImage: exp?.image_url,
        expTitle: exp?.title || targetReel?.title || caption,
        price: exp?.verified_price || 0,
        eligibility: exp?.eligibility_rules || '',
        unread: true,
      }
      setDmMessages((prev) => [newMsg, ...prev])
      setExtracting(false)
      setShareReel(null)
      return true
    } catch {
      setError('Backend unreachable. Make sure FastAPI is running.')
      setExtracting(false)
    }
  }

  function openMessagesInbox() {
    setError('')
    setDmView('inbox')
  }

  function openBucketlisttThread() {
    setError('')
    setDmView('thread')
  }

  useEffect(() => {
    if (dmView === 'thread' && dmMessages.some((message) => message.unread)) {
      setDmMessages((prev) => prev.map((message) => ({ ...message, unread: false })))
    }
  }, [dmView, dmMessages])

  const unreadDmCount = dmMessages.filter((m) => m.unread).length

  function handleNavClick(key) {
    if (key !== 'messages') setDmView(null)
    setActiveNav(key)
    if (key === 'create') {
      setError('')
      setUrlModalOpen(true)
    } else if (key === 'messages') {
      openMessagesInbox()
    } else if (key === 'search') {
      setSearchOpen((prev) => !prev)
    } else if (key === 'profile') {
      selectFeed('saved')
    } else if (key === 'reels' || key === 'home') {
      selectFeed('reels')
    }
  }

  const railItems = [
    { key: 'home', label: 'Home', icon: Home },
    { key: 'reels', label: 'Reels', icon: ReelsIcon },
    { key: 'messages', label: 'Messages', icon: Send, badge: unreadDmCount > 0 ? String(unreadDmCount) : null },
    { key: 'search', label: 'Search', icon: Search },
    { key: 'notifications', label: 'Notifications', icon: Heart },
    { key: 'create', label: 'Test URL', icon: Plus },
    { key: 'profile', label: 'Profile', icon: User },
  ]

  if (!reels.length) return <AppLaunch instagram />

  return (
    <>
      {launching && <AppLaunch />}
      <div inert={launching ? '' : undefined} className="relative flex h-dvh w-full overflow-hidden bg-white text-neutral-950">
      {/* Narrow Instagram Icon Sidebar (Tablet + Desktop) */}
      <aside className="z-20 hidden w-[72px] shrink-0 flex-col items-center justify-between bg-white py-6 md:flex">
        <button
          type="button"
          onClick={() => handleNavClick('reels')}
          className="rounded-xl p-2.5 text-neutral-950 transition hover:bg-neutral-100"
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
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex h-12 w-12 items-center justify-center rounded-xl transition hover:bg-neutral-100 ${
                  isActive ? 'text-neutral-950' : 'text-neutral-600 hover:text-neutral-950'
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
            <div className="absolute bottom-2 left-16 z-30 w-60 rounded-2xl border border-neutral-200 bg-white p-1.5 shadow-2xl">
              <button
                type="button"
                onClick={() => {
                  setMorePopoverOpen(false)
                  setUrlModalOpen(true)
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-neutral-950 hover:bg-neutral-100"
              >
                <Link2 className="h-4 w-4 text-sky-700" /> Paste Live URL (yt-dlp)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMorePopoverOpen(false)
                  openBucketlisttThread()
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-neutral-950 hover:bg-neutral-100"
              >
                <Send className="h-4 w-4 text-[#DD2A7B]" /> DM @bucketlistt Bot
              </button>
              <button
                type="button"
                onClick={() => {
                  setMorePopoverOpen(false)
                  if (currentReel) openShare(currentReel)
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-[#FF4D3D] hover:bg-neutral-100"
              >
                <Sparkles className="h-4 w-4" /> Send Reel to Bucketlistt
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMorePopoverOpen((p) => !p)}
            title="Menu"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-neutral-950 transition hover:bg-neutral-100"
          >
            <Menu className="h-6 w-6" />
          </button>
          <button
            type="button"
            onClick={() => setUrlModalOpen(true)}
            title="Tools & Apps"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950"
          >
            <LayoutGrid className="h-5 w-5" />
          </button>
        </div>
      </aside>

      {/* Main Responsive Stage */}
      <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-white">
        {/* Search Filter Bar */}
        {searchOpen && (
          <div className="z-20 mx-auto w-full max-w-[420px] border-b border-neutral-200 bg-white px-3 py-2">
            <div className="flex items-center gap-2 rounded-xl bg-neutral-100 px-3 py-1.5">
              <Search className="h-4 w-4 text-neutral-600" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search Reels (Rishikesh, Bungee, Goa)..."
                className="w-full bg-transparent text-xs text-neutral-950 placeholder-neutral-500 focus:outline-none"
              />
              {searchTerm && (
                <button type="button" onClick={() => setSearchTerm('')} className="text-neutral-600">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Center Workspace: Bottom-Left Info (md+) + Center 9:16 Video + Right Action Column (md+) */}
        <div className="reels-stage relative flex min-h-0 min-w-0 w-full flex-1 items-center justify-center overflow-hidden">
          <header className={`absolute inset-x-0 top-0 z-20 flex h-16 items-center justify-center gap-5 md:hidden ${currentReel ? 'bg-gradient-to-b from-black/35 to-transparent text-white' : 'text-neutral-950'}`}>
            <button type="button" aria-label="Create from URL" onClick={() => handleNavClick('create')} className="absolute left-1 grid size-12 place-items-center"><Plus size={26} /></button>
            <button type="button" aria-pressed={feedMode === 'reels'} onClick={() => handleNavClick('reels')} className="text-xl font-bold aria-[pressed=false]:opacity-70">Reels</button>
            <button type="button" aria-pressed={feedMode === 'friends'} onClick={() => { setActiveNav('reels'); selectFeed('friends') }} className="flex items-center gap-2 text-xl font-bold aria-[pressed=false]:opacity-80">
              Friends
              <span className="flex -space-x-2">{recipients.slice(0, 3).map((person) => <img key={person.name} src={person.photo} alt="" className="size-5 rounded-full object-cover ring-1 ring-white/60" />)}</span>
            </button>
          </header>
          {/* Tablet / Desktop Bottom-Left Creator & Caption Block (Matches Screenshot) */}
          {currentReel && (
            <div className="hidden min-w-0 w-full max-w-[306px] flex-col justify-self-end self-end pb-4 pl-2 pr-5 lg:pr-8 md:flex">
              <div className="mb-2 flex items-center gap-2">
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full p-[1.5px] ${IG_GRADIENT}`}>
                  <div className="flex h-full w-full items-center justify-center rounded-full bg-white text-xs font-bold text-neutral-950">
                    {currentReel.creator[1]?.toUpperCase()}
                  </div>
                </div>
                <span className="truncate text-sm font-semibold text-neutral-950">
                  {currentReel.creator.replace('@', '')}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setFollowing((p) => ({ ...p, [currentReel.creator]: !p[currentReel.creator] }))
                  }
                  className="text-xs font-semibold text-sky-700 hover:text-neutral-950"
                >
                  {following[currentReel.creator] ? 'Following' : 'Follow'}
                </button>
              </div>
              <p className="text-sm font-medium text-neutral-950">{currentReel.title}</p>
              <p className="mt-1 text-sm leading-snug text-neutral-700 line-clamp-3">
                {currentReel.caption}
              </p>
            </div>
          )}

          {/* Center Vertical Snap-Scroll 9:16 Reels Column */}
          <div
            ref={feedRef}
            className="no-scrollbar h-full w-full snap-y snap-mandatory overflow-y-scroll bg-white md:col-start-2 md:aspect-[9/16] md:h-auto md:max-h-full md:max-w-none md:rounded-[5px] md:shadow-[0_0_80px_18px_rgb(45_60_48_/_0.13)]"
          >
            {filteredReels.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-neutral-600">
                <p>{searchTerm ? `No reels matched “${searchTerm}”` : feedMode === 'friends' ? 'Follow a creator to see their reels here.' : 'Your saved reels appear here.'}</p>
                <button
                  type="button"
                  onClick={() => handleNavClick('reels')}
                  className="rounded-lg bg-[#0095F6] px-3 py-1.5 font-semibold text-white"
                >
                  Show all reels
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
                  className="relative h-full w-full shrink-0 snap-start overflow-hidden bg-white"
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
                    <div className="flex flex-col items-center gap-1">
                      <MessageCircle aria-hidden="true" className="h-7 w-7 text-white" />
                      <span className="text-[11px] font-medium text-white">{reel.comments_count}<span className="sr-only"> comments</span></span>
                    </div>
                    <button type="button" aria-label="Repost reel" aria-pressed={!!reposted[reel.id]} onClick={() => setReposted((prev) => ({ ...prev, [reel.id]: !prev[reel.id] }))} className="flex flex-col items-center gap-1 text-white aria-pressed:text-emerald-300">
                      <Repeat2 size={26} /><span className="text-[11px]">{reposted[reel.id] ? '404' : '403'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        openShare(reel)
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
                      <img src={reel.thumb_url} alt="" className="size-9 shrink-0 rounded-full border border-white object-cover" />
                      <span className="truncate text-sm font-bold text-white">{reel.creator.replace('@', '')}</span>
                      <button type="button" aria-pressed={!!following[reel.creator]} onClick={() => setFollowing((prev) => ({ ...prev, [reel.creator]: !prev[reel.creator] }))} className="rounded-lg border border-white px-2.5 py-1 text-xs font-semibold text-white">{following[reel.creator] ? 'Following' : 'Follow'}</button>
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
            <div className="hidden md:flex flex-col items-center justify-end self-end justify-self-start pb-1 pl-5 lg:pl-7 gap-4 shrink-0">
              <button
                type="button"
                onClick={() => setLiked((p) => ({ ...p, [currentReel.id]: !p[currentReel.id] }))}
                className="flex flex-col items-center gap-1 text-neutral-950 hover:opacity-80"
              >
                <Heart
                  className={`h-6 w-6 ${
                    liked[currentReel.id] ? 'fill-[#FF3040] text-[#FF3040]' : 'text-neutral-950'
                  }`}
                />
                <span className="text-[11px] font-medium text-neutral-600">{currentReel.likes}</span>
              </button>

              <div className="flex flex-col items-center gap-1">
                <MessageCircle aria-hidden="true" className="h-6 w-6" />
                <span className="text-[11px] font-medium text-neutral-600">
                  {currentReel.comments_count}<span className="sr-only"> comments</span>
                </span>
              </div>

              <button
                type="button"
                onClick={() => setReposted((p) => ({ ...p, [currentReel.id]: !p[currentReel.id] }))}
                className={`flex flex-col items-center gap-1 hover:opacity-80 ${
                  reposted[currentReel.id] ? 'text-emerald-700' : 'text-neutral-950'
                }`}
                title="Repost"
              >
                <Repeat2 className="h-6 w-6" />
                <span className="text-[11px] font-medium text-neutral-600">
                  {reposted[currentReel.id] ? '404' : '403'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setError('')
                  openShare(currentReel)
                }}
                className="flex flex-col items-center gap-1 text-neutral-950 transition hover:scale-105"
                title="Share to Bucketlistt or WhatsApp"
              >
                <Send className="h-6 w-6 text-neutral-950" />
                <span className="text-[11px] font-medium text-neutral-600">33.3K</span>
              </button>

              <button
                type="button"
                onClick={() => setSaved((p) => ({ ...p, [currentReel.id]: !p[currentReel.id] }))}
                className="text-neutral-950 hover:opacity-80"
              >
                <Bookmark
                  className={`h-6 w-6 ${saved[currentReel.id] ? 'fill-current text-neutral-950' : ''}`}
                />
              </button>

              <button
                type="button"
                onClick={() => setSaved((p) => ({ ...p, [currentReel.id]: !p[currentReel.id] }))}
                className="text-neutral-600 hover:text-neutral-950"
              >
                <MoreHorizontal className="h-5 w-5" />
              </button>

              <img
                src={currentReel.thumb_url}
                alt="Audio"
                className="h-7 w-7 rounded-md border border-neutral-300 object-cover"
              />
            </div>
          )}

          {/* Far-Right Up/Down Scroll Chevrons (Tablet + Desktop) */}
          <div className="absolute right-5 top-1/2 hidden -translate-y-1/2 flex-col gap-3 md:flex">
            <button
              type="button"
              onClick={() => scrollToReel(activeIdx - 1)}
              disabled={activeIdx === 0}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-950 shadow-lg transition hover:bg-neutral-100 disabled:opacity-25"
              title="Previous Reel"
            >
              <ChevronUp className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollToReel(activeIdx + 1)}
              disabled={activeIdx >= filteredReels.length - 1}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-950 shadow-lg transition hover:bg-neutral-100 disabled:opacity-25"
              title="Next Reel"
            >
              <ChevronDown className="h-5 w-5" />
            </button>
          </div>

          {/* Floating Bottom-Right Messages Pill (Matches Screenshot!) */}
          <button
            type="button"
            onClick={openMessagesInbox}
            className="absolute bottom-6 right-8 hidden min-h-12 items-center gap-3 xl:w-60 rounded-full border border-neutral-200 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-950 shadow-xl transition hover:bg-neutral-100 md:flex"
          >
            <div className="relative">
              <Send className="h-4 w-4 text-neutral-950" />
              {unreadDmCount > 0 && (
                <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF3040] px-1 text-[9px] font-bold text-white">
                  {unreadDmCount}
                </span>
              )}
            </div>
            <span>Messages</span>
            <div className="ml-auto flex -space-x-2">
              {[bucketlisttIcon, recipients[0].photo, recipients[1].photo].map((photo) => (
                <img key={photo} src={photo} alt="" className="h-6 w-6 rounded-full border-2 border-white object-cover" />
              ))}
            </div>
          </button>
        </div>

        {/* Mobile Bottom Instagram Nav Bar (< md) */}
        <nav aria-label="Bottom navigation" className="flex h-12 shrink-0 items-center justify-around bg-[#0c1014] text-white md:hidden">
          {['home', 'reels', 'messages', 'search', 'profile'].map((key) => {
            const { icon: Icon, label } = railItems.find((item) => item.key === key)
            const selected = dmView ? key === 'messages' : key === activeNav
            return (
              <button key={key} type="button" aria-label={label} aria-current={selected ? 'page' : undefined}
                onClick={() => handleNavClick(key)} className="relative grid h-10 w-14 place-items-center rounded-full aria-[current=page]:bg-white/10">
                {key === 'profile' ? <img src={recipients[0].photo} alt="" className="size-6 rounded-full object-cover" /> : <Icon size={25} />}
                {key === 'messages' && unreadDmCount > 0 && <span aria-label={`${unreadDmCount} unread`} className="absolute right-2 top-2 size-2 rounded-full bg-red-500" />}
              </button>
            )
          })}
        </nav>
      </main>

      {/* Instagram Share Modal (Compact, Clean Layout Matching Reference) */}
      {shareReel && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 p-0 backdrop-blur-[1px] md:items-center md:p-4"
          onClick={() => !extracting && setShareReel(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Share reel"
            className="flex max-h-[92dvh] w-full md:h-[min(510px,88dvh)] md:max-w-[390px] flex-col overflow-hidden rounded-t-[28px] bg-white text-neutral-900 shadow-2xl md:rounded-[28px]"
          >
            <button type="button" aria-label="Close share sheet" disabled={extracting}
              onClick={() => setShareReel(null)}
              className="flex h-5 w-full shrink-0 items-start justify-center pt-2">
              <span className="h-[3px] w-8 rounded-full bg-neutral-400" />
            </button>
            <div className="mx-3 mb-2 flex shrink-0 items-center gap-2 rounded-full bg-neutral-100 px-3 py-2">
              <Search className="h-4 w-4 text-neutral-500" />
              <input type="search" aria-label="Search recipients" value={shareSearch}
                onChange={(e) => setShareSearch(e.target.value)} placeholder="Search"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
            </div>

            {(dmToast || extracting || error) && (
              <div className="mx-4 mb-2 max-h-[25%] overflow-y-auto rounded-xl bg-slate-100 px-3 py-2 text-xs">
                {extracting ? (
                  <span role="status" aria-label="Sending reel" className="block size-4 rounded-full border-2 border-neutral-300 border-t-neutral-700 motion-safe:animate-spin" />
                ) : error ? (
                  <p className="font-medium text-rose-600">{error}</p>
                ) : (
                  <p className="font-semibold text-emerald-700">{dmToast}</p>
                )}
              </div>
            )}

            {/* Recipients */}
            <div className="no-scrollbar grid h-[312px] min-h-0 shrink grid-cols-3 auto-rows-[88px] content-start gap-x-2 gap-y-3 overflow-y-auto overscroll-contain px-3 py-3 md:h-auto md:flex-1">
              {recipients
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
                    <img
                      src={c.photo}
                      alt=""
                      width={80}
                      height={80}
                      className="size-16 shrink-0 rounded-full border border-slate-200 object-cover transition group-hover:scale-105"
                    />
                    <span className="w-full truncate text-[11px] leading-tight text-slate-800">
                      {c.name}
                    </span>
                  </button>
                ))}
            </div>

            {/* Bottom Share Apps Strip (Matches Screenshot) */}
            <div className="no-scrollbar flex shrink-0 items-start overflow-x-auto border-t border-neutral-100 px-1 pt-3 pb-[max(18px,env(safe-area-inset-bottom))]">
              <button type="button" disabled={!!storyReels[shareReel.id]}
                onClick={() => {
                  setStoryReels((prev) => ({ ...prev, [shareReel.id]: true }))
                  setDmToast('Reel added to your story')
                }}
                className="flex w-1/5 shrink-0 flex-col items-center gap-1.5 text-[11px]">
                <div className="flex h-13 w-13 items-center justify-center rounded-full bg-neutral-100"><CircleFadingPlus /></div>
                <span>{storyReels[shareReel.id] ? 'Added to story' : 'Add to story'}</span>
              </button>
              <button type="button" onClick={() => shareLink(true)}
                className="flex w-1/5 shrink-0 flex-col items-center gap-1.5 text-[11px]">
                <div className="flex h-13 w-13 items-center justify-center rounded-full bg-neutral-100"><Share /></div>
                <span>Share to...</span>
              </button>
              <button
                type="button"
                onClick={() => shareLink(false)}
                className="flex w-1/5 shrink-0 flex-col items-center gap-1.5 text-[11px]"
              >
                <div className="flex h-13 w-13 items-center justify-center rounded-full bg-slate-100 text-slate-800 hover:bg-slate-200">
                  <Link2 className="h-6 w-6" />
                </div>
                <span className="text-[11px] text-slate-700">Copy link</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDmToast('Converting Reel into a WhatsApp Squad Poll...')
                  runExtraction({ reel_id: shareReel.id, source_channel: 'whatsapp_share' })
                }}
                className="flex w-1/5 shrink-0 flex-col items-center gap-1.5 text-[11px]"
              >
                <div className="flex h-13 w-13 items-center justify-center rounded-full bg-[#25D366]">
                  <svg viewBox="0 0 32 32" className="h-7 w-7 fill-current" aria-hidden="true">
                    <path d="M16 3C8.82 3 3 8.82 3 16c0 2.3.6 4.54 1.74 6.51L3 29l6.68-1.71A12.94 12.94 0 0 0 16 29c7.18 0 13-5.82 13-13S23.18 3 16 3zm7.48 18.23c-.31.88-1.82 1.68-2.52 1.78-.65.1-1.47.14-2.38-.15-.55-.17-1.26-.41-2.16-.8-3.8-1.64-6.28-5.47-6.47-5.73-.19-.26-1.55-2.06-1.55-3.93 0-1.87.98-2.79 1.33-3.17.35-.38.76-.48 1.01-.48h.73c.23 0 .55-.09.86.66.31.76 1.06 2.61 1.15 2.8.09.19.16.41.03.66-.13.26-.19.41-.38.64-.19.22-.4.5-.57.67-.19.19-.39.4-.17.78.22.38.99 1.63 2.13 2.64 1.46 1.3 2.7 1.7 3.08 1.89.38.19.6.16.82-.1.22-.25.95-1.11 1.2-1.49.25-.38.51-.31.86-.19.35.13 2.22 1.05 2.6 1.24.38.19.63.28.73.44.09.16.09.92-.22 1.8z" />
                  </svg>
                </div>
                <span className="text-[11px] text-slate-700">WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => runExtraction({ reel_id: shareReel.id, source_channel: 'app_share' })}
                className="flex w-1/5 shrink-0 flex-col items-center gap-1.5 text-[11px]"
              >
                <img
                  src={bucketlisttIcon}
                  alt="bucketlistt"
                  className="h-13 w-13 rounded-full border border-slate-200 object-cover"
                />
                <span className="text-[11px] font-semibold text-slate-800">Bucketlistt</span>
              </button>

              <button
                type="button"
                onClick={() => handleDmBucketlistt(shareReel)}
                className="flex w-1/5 shrink-0 flex-col items-center gap-1.5 text-[11px]"
              >
                <div className="flex h-13 w-13 items-center justify-center rounded-full bg-gradient-to-tr from-blue-600 via-violet-600 to-pink-500 text-white">
                  <MessageCircle className="h-6 w-6" />
                </div>
                <span className="text-[11px] text-slate-700">Messenger</span>
              </button>

              <button
                type="button"
                onClick={() => setDmToast('Email share link copied!')}
                className="flex w-1/5 shrink-0 flex-col items-center gap-1.5 text-[11px]"
              >
                <div className="flex h-13 w-13 items-center justify-center rounded-full bg-slate-100 text-slate-800 hover:bg-slate-200">
                  <Mail className="h-6 w-6" />
                </div>
                <span className="text-[11px] text-slate-700">Email</span>
              </button>

              <button
                type="button"
                onClick={() => setDmToast('Shared to X!')}
                className="flex w-1/5 shrink-0 flex-col items-center gap-1.5 text-[11px]"
              >
                <div className="flex h-13 w-13 items-center justify-center rounded-full bg-slate-100 text-xs font-extrabold text-slate-900 hover:bg-slate-200">
                  𝕏
                </div>
                <span className="text-[11px] text-slate-700">X</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {dmView && (
        <MessagesPanel view={dmView} messages={dmMessages}
          busy={extracting} error={error} onSend={handleDmBucketlistt}
          sampleReplies={sampleReplies} onContact={setDmView}
          onReply={(name, text) => setSampleReplies((prev) => ({ ...prev, [name]: [...(prev[name] || []), text] }))}
          onThread={openBucketlisttThread} onBack={openMessagesInbox}
          onClose={() => setDmView(null)} onTrip={(squadId) => onExtracted(squadId, true)} />
      )}

      {/* Live yt-dlp URL Modal */}
      {urlModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/35 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-4 text-neutral-950 shadow-2xl">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-bold">Test Live Video URL (yt-dlp)</h3>
              <button type="button" onClick={() => setUrlModalOpen(false)} className="text-neutral-600">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-3 text-xs text-neutral-600">
              Paste any public YouTube Short or video URL to extract and match against Bucketlistt’s DB.
            </p>
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://youtube.com/shorts/..."
              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs text-neutral-950 placeholder-neutral-500 focus:border-[#0095F6] focus:outline-none"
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
    </>
  )
}
