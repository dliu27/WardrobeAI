export interface InlineImage { mimeType: string; data: string }
export interface Garment extends InlineImage { label: string }

export class TryOnError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

export const buildPrompt = (garments: Garment[]) =>
  `Virtual clothing try-on. Image 1 is a full-body photo of an adult who has asked to see themselves in their own clothes. The remaining images are the garments, in order:
${garments.map((g, i) => `- Image ${i + 2}: ${g.label}`).join('\n')}

Produce one photorealistic image of the same person wearing all of these garments together.
- Keep the face, hair, body shape, skin tone, pose, background, framing and lighting of image 1 unchanged.
- Replace only the clothing. Match each garment's color, pattern, cut and details, with natural drape and layering (outerwear on top, open enough to show the top).
- Where no garment is supplied for part of the body, keep what the person is already wearing. Keep them fully clothed.
- If the person in image 1 looks under 18, do not produce an image; reply with text saying so.`

interface Interaction {
  steps?: { type: string; content?: { type: string; data?: string; mime_type?: string; text?: string }[] }[]
}

export function readImage(body: Interaction): string {
  const parts = (body.steps ?? []).filter((s) => s.type === 'model_output').flatMap((s) => s.content ?? [])
  const image = parts.findLast((p) => p.type === 'image' && p.data)
  if (image) return `data:${image.mime_type ?? 'image/png'};base64,${image.data}`
  const text = parts.find((p) => p.type === 'text' && p.text)?.text
  throw new TryOnError(422, text ? `No image was made: ${text.slice(0, 200)}` : 'The image model declined this photo. Try a different one.')
}

export async function generateTryOn(person: InlineImage, garments: Garment[]): Promise<string> {
  const key = process.env.GEMINI_API_KEY
  if (!key) throw new TryOnError(503, 'Try-on is not connected yet. Add GEMINI_API_KEY to .env and restart.')
  let res: Response
  try {
    res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json', 'Api-Revision': '2026-05-20' },
      signal: AbortSignal.timeout(180_000),
      body: JSON.stringify({
        model: process.env.GEMINI_IMAGE_MODEL || 'gemini-nano-banana-3',
        store: false, // ask Google not to keep the photo for later retrieval
        input: [
          ...[person, ...garments].map((i) => ({ type: 'image', mime_type: i.mimeType, data: i.data })),
          { type: 'text', text: buildPrompt(garments) },
        ],
        response_format: { type: 'image', mime_type: 'image/png', aspect_ratio: '3:4' },
      }),
    })
  } catch {
    throw new TryOnError(502, 'The image service did not respond. Try again.')
  }
  if (!res.ok) {
    console.error('Gemini error', res.status, (await res.text()).slice(0, 500))
    if (res.status === 429) throw new TryOnError(429, 'Gemini quota reached. Wait a minute, or check your plan.')
    if (res.status === 401 || res.status === 403) throw new TryOnError(503, 'Gemini rejected the API key. Check GEMINI_API_KEY.')
    throw new TryOnError(502, `The image service returned an error (${res.status}).`)
  }
  return readImage((await res.json()) as Interaction)
}
