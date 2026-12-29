import { useEffect, useState } from 'react'
import { Bookmark, Shirt, Sparkles, Target } from 'lucide-react'
import { useWardrobe } from './state.tsx'
import { Closet } from './views/Closet.tsx'
import { Outfits } from './views/Outfits.tsx'
import { Saved } from './views/Saved.tsx'
import { Gaps } from './views/Gaps.tsx'

const TABS = [
  { id: 'closet', label: 'Closet', icon: Shirt },
  { id: 'outfits', label: 'Outfits', icon: Sparkles },
  { id: 'saved', label: 'Saved & trips', icon: Bookmark },
  { id: 'gaps', label: 'Weak spots', icon: Target },
] as const
export type Tab = (typeof TABS)[number]['id']
const fromHash = (): Tab => TABS.find((t) => t.id === location.hash.slice(1))?.id ?? 'closet'

export function App() {
  const { ready, loadError } = useWardrobe()
  const [tab, setTab] = useState<Tab>(fromHash)
  const [anchorId, setAnchorId] = useState<string | null>(null)

  useEffect(() => {
    const on = () => { setTab(fromHash()); scrollTo(0, 0) }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  const go = (t: Tab) => { location.hash = t }

  return (
    <>
      <header className="bar">
        <a href="#closet" className="brand">
          <svg viewBox="0 0 32 24" width="30" aria-hidden><path d="M13 6a3 3 0 1 1 3 3v3L3 20h26l-13-8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          WardrobeAI
        </a>
        <nav aria-label="Main">
          {TABS.map(({ id, label, icon: Icon }) => (
            <a key={id} href={`#${id}`} aria-current={tab === id ? 'page' : undefined}><Icon size={18} aria-hidden /><span>{label}</span></a>
          ))}
        </nav>
      </header>
      <main>
        {ready && loadError && <p className="notice bad" role="alert">Your closet could not be loaded, so nothing can be changed. {loadError} Then reload this page.</p>}
        {ready && !loadError && (
          <div className="view" key={tab}>
            {tab === 'closet' && <Closet onStyle={(id) => { setAnchorId(id); go('outfits') }} />}
            {tab === 'outfits' && <Outfits anchorId={anchorId} setAnchorId={setAnchorId} go={go} />}
            {tab === 'saved' && <Saved go={go} />}
            {tab === 'gaps' && <Gaps go={go} />}
          </div>
        )}
      </main>
    </>
  )
}
