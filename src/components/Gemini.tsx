import { useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { buildSkill, exportItems } from '../lib/gemini.ts'
import { useWardrobe } from '../state.tsx'
import { Dialog } from './ui.tsx'

export function GeminiDialog({ onClose }: { onClose: () => void }) {
  const { items, saved, trips, toast } = useWardrobe()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const count = exportItems(items).length

  const download = async () => {
    setBusy(true); setError('')
    try {
      const url = URL.createObjectURL(await buildSkill(items, saved, trips))
      Object.assign(document.createElement('a'), { href: url, download: 'my-wardrobe.zip' }).click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
      toast('Downloaded my-wardrobe.zip')
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <Dialog title="Use your closet in Gemini" onClose={onClose}>
      <p>Download your closet as a Gemini skill, a small add-on Gemini reads when you ask about clothes.</p>
      <button className="btn wide-btn" disabled={busy || !count} onClick={download}>{busy ? <Loader2 size={18} className="spin" /> : <Download size={18} />} Download {count} piece{count === 1 ? '' : 's'}</button>
      {!count && <p className="notice">Add your own clothes first. Sample pieces are not exported.</p>}
      {error && <p className="notice bad" role="alert">{error}</p>}
      <ol className="steps">
        <li>On a computer, open <a href="https://gemini.google.com" target="_blank" rel="noreferrer">gemini.google.com</a> and click <b>Customize</b> in the sidebar (it may be under <b>More</b>), then <b>Skills</b>.</li>
        <li>Click <b>Create</b>, then <b>Upload</b>, and choose <b>my-wardrobe.zip</b>. Review it and click <b>Create</b>.</li>
        <li>Ask in any chat, for example “What should I wear to dinner tonight?” To make sure Gemini uses it, type <b>/</b> and pick <b>my-wardrobe</b>.</li>
      </ol>
      <p className="hint">Gemini gets a copy, so it won’t see later changes. After adding clothes, download again, open the skill, and choose <b>More</b>, then <b>Replace skill</b>. Uploading shares these photos with Google under your Gemini privacy settings.</p>
    </Dialog>
  )
}
