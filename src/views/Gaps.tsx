import { useMemo } from 'react'
import { ShoppingBag } from 'lucide-react'
import { analyzeWardrobe } from '../lib/analysis.ts'
import { useWardrobe } from '../state.tsx'
import { cap, Dot, Empty } from '../components/ui.tsx'
import type { Tab } from '../App.tsx'

const STATUS = { strong: 'Covered', thin: 'Thin', missing: 'Not covered' }
const SEVERITY = { high: 'Fix first', medium: 'Worth fixing', low: 'Nice to have' }

export function Gaps({ go }: { go: (t: Tab) => void }) {
  const { items } = useWardrobe()
  const { weaknesses, readiness } = useMemo(() => analyzeWardrobe(items), [items])
  if (!items.length) return <><div className="head"><h1>Weak spots</h1></div><Empty title="Nothing to analyze yet" action={<button className="btn" onClick={() => go('closet')}>Go to closet</button>}>Add your clothes and this page will show what’s missing and what to buy.</Empty></>
  return (
    <>
      <div className="head"><h1>{weaknesses.length ? `${weaknesses.length} weak spot${weaknesses.length > 1 ? 's' : ''} in your wardrobe` : 'No weak spots found'}</h1></div>
      <div className="readiness">
        {readiness.map((r) => <div key={r.occasion} className={r.status}><span>{r.occasion}</span><strong>{r.good}</strong><small>good outfit{r.good === 1 ? '' : 's'} · {STATUS[r.status]}</small></div>)}
      </div>
      {weaknesses.length === 0 && <p className="quiet">Every occasion has good options, with enough tops, bottoms, shoes and layers to go around.</p>}
      <div className="gaps">
        {weaknesses.map((w, n) => (
          <article key={w.id} className={`gap ${w.severity}`} style={{ animationDelay: `${n * 50}ms` }}>
            <div><span className="sev">{SEVERITY[w.severity]}</span><h2>{w.title}</h2><p>{w.why}</p></div>
            <div className="buy">
              <h3><ShoppingBag size={16} aria-hidden /> What to buy</h3>
              <ul>{w.buy.map((b) => <li key={b.name}><Dot color={b.color} /><span><strong>{b.name}</strong><small>{cap(b.vibe)} · {cap(b.warmth)}</small></span></li>)}</ul>
              {w.unlocks > 0 && <p className="unlock">{w.buy.length > 1 ? 'The first one adds' : 'Adds'} {w.unlocks} good outfit{w.unlocks > 1 ? 's' : ''} with clothes you own</p>}
            </div>
          </article>
        ))}
      </div>
    </>
  )
}
