import { useEffect, useState } from 'react'
import { Icon } from '../components/icons/Icon'
import { addPage } from '../components/pageActions'

/** Shown with no page open. The phone's home (recents and tree) comes in Phase 4. */
export function HomeScreen({ notFound }: { notFound?: boolean }) {
  // A page created a moment ago may not be in the index yet: wait before saying it's missing.
  const [waiting, setWaiting] = useState(notFound)
  useEffect(() => {
    if (!notFound) return
    const timer = setTimeout(() => setWaiting(false), 600)
    return () => clearTimeout(timer)
  }, [notFound])
  if (notFound && waiting) return null

  return (
    <div className="home">
      <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="72" height="72" />
      <h1>{notFound ? 'Page not found' : __APP__.name}</h1>
      <p>{notFound ? 'This page isn’t on this device.' : 'Pick a page in the sidebar, or start a new one.'}</p>
      <button type="button" className="primary-button" onClick={() => void addPage()}>
        <Icon name="plus" />
        New page
      </button>
    </div>
  )
}
