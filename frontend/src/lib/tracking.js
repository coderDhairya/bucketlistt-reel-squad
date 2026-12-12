// Team tag carried on every link to bucketlistt.com, so Bucketlistt can attribute
// visits/bookings to this team. Override at build time with VITE_TEAM_TAG.
export const TEAM_TAG = import.meta.env.VITE_TEAM_TAG || 'reelsquad'

export function withTeamTag(url, squadId) {
  try {
    const u = new URL(url)
    u.searchParams.set('utm_source', 'thenextbet')
    u.searchParams.set('utm_medium', 'squad_link')
    u.searchParams.set('utm_campaign', TEAM_TAG)
    if (squadId) u.searchParams.set('utm_content', squadId)
    return u.toString()
  } catch {
    return url
  }
}

// Fire-and-forget event log. sendBeacon survives the page navigating away
// (e.g. when the user taps a link that opens Bucketlistt or WhatsApp).
export function trackEvent(type, squadId = null) {
  const body = JSON.stringify({ type, squad_id: squadId })
  try {
    if (navigator.sendBeacon?.('/api/event', new Blob([body], { type: 'application/json' }))) return
  } catch {
    // fall through to fetch
  }
  fetch('/api/event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {})
}
