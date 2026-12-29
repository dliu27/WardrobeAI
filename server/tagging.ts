import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import { CATEGORIES, COLORS, VIBES, WARMTHS } from '../src/lib/types.ts'

const TaggedPhoto = z.object({
  items: z.array(
    z.object({
      name: z.string().describe('Short specific name, 2-4 words, e.g. "Cropped denim jacket"'),
      category: z.enum(CATEGORIES),
      color: z.enum(COLORS).describe('Dominant color; multicolor only when no single color dominates'),
      vibe: z.enum(VIBES),
      warmth: z.enum(WARMTHS).describe('light: summer weight, medium: year-round, warm: insulating'),
      box: z.object({ left: z.number(), top: z.number(), right: z.number(), bottom: z.number() }).describe('Absolute pixel coordinates around the whole item'),
    }),
  ),
})

let client: Anthropic | undefined

/** One photo can hold several garments (a flat lay, or someone wearing an outfit). */
export async function tagPhoto(mediaType: 'image/jpeg' | 'image/png' | 'image/webp', data: string, width: number, height: number) {
  client ??= new Anthropic() // env key, or an `ant auth login` profile
  const response = await client.beta.messages.parse(
    {
      model: 'claude-opus-5-6',
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: betaZodOutputFormat(TaggedPhoto) },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mediaType, data } },
            {
              type: 'text',
              text: `Catalogue the clothing in this ${width}x${height} pixel photo for a digital wardrobe. List each distinct garment, pair of shoes and accessory that is a main subject, once each. Ignore background clutter, underwear and the person wearing the clothes. Give each box in absolute pixels of this image. Return an empty list if there is no clothing.`,
            },
          ],
        },
      ],
    },
    { timeout: 90_000 },
  )
  if (response.stop_reason !== 'end_turn' || !response.parsed_output) throw new Error(`Tagging stopped early: ${response.stop_reason}`)
  return response.parsed_output.items
}

/** Turn SDK failures into something the UI can show. */
export function taggingError(err: unknown): { status: number; message: string } {
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.CredentialsError || (err instanceof Error && /authentication method|api.?key|credential/i.test(err.message)))
    return { status: 503, message: 'AI tagging is not connected yet. See Setup in the README.' }
  if (err instanceof Anthropic.APIError && /usage limits/i.test(err.message)) return { status: 429, message: 'You reached your Claude spend limit. Raise it in the Claude Console.' }
  if (err instanceof Anthropic.RateLimitError) return { status: 429, message: 'Claude is rate limiting requests. Try again in a minute.' }
  if (err instanceof Anthropic.APIConnectionError) return { status: 502, message: 'Could not reach Claude. Check your connection.' }
  if (err instanceof Anthropic.APIError) return { status: 502, message: /credit balance/i.test(err.message) ? 'Your Anthropic account is out of credits.' : 'Claude could not tag this photo.' }
  return { status: 502, message: 'Claude could not tag this photo.' }
}
