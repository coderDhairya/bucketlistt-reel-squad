import { useEffect, useState } from 'react'
import IGClone from './components/IGClone'
import SquadCard from './components/SquadCard'

function parseRoute() {
  const match = window.location.pathname.match(/^\/squad\/([^/]+)/)
  return match ? { view: 'squad', squadId: match[1] } : { view: 'ig', squadId: null }
}

export default function App() {
  const [route, setRoute] = useState(parseRoute)
  const [reels, setReels] = useState([])

  useEffect(() => {
    fetch('/api/ig-reels')
      .then((r) => r.json())
      .then((d) => setReels(d.reels || []))
      .catch(() => {})

    const onPop = () => setRoute(parseRoute())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  function navigateToSquad(squadId, fromMessages = false) {
    window.history.pushState({}, '', `/squad/${squadId}`)
    setRoute({ view: 'squad', squadId, fromMessages })
  }

  if (route.view === 'squad' && route.squadId) {
    return (
      <div className={route.fromMessages ? 'trip-details-enter' : undefined}>
        <SquadCard squadId={route.squadId} />
      </div>
    )
  }

  return <IGClone reels={reels} onExtracted={navigateToSquad} />
}
