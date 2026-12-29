import vine from '@vinejs/vine'
import { CORNERS, FRAME_TEXT_MAX, FRAMES, PATTERNS } from '../utils/qr_svg.js'

const PNG_PREFIX = 'data:image/png;base64,'
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

// Le contenu doit vraiment commencer comme un fichier PNG
const isPng = vine.createRule((value, _options, field) => {
  if (typeof value !== 'string') {
    return
  }
  const content = Buffer.from(value.slice(PNG_PREFIX.length), 'base64')
  if (!content.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) {
    field.report('Le logo doit être une image PNG', 'png', field)
  }
})

const color = () => vine.string().regex(/^#[0-9a-f]{6}$/i)

export const qrStyleValidator = vine.create({
  color: color(),
  background: color(),
  // La page réduit le logo à 256 px avant de l'envoyer
  logo: vine
    .string()
    .maxLength(200_000)
    .regex(/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/)
    .use(isPng())
    .nullable(),
  pattern: vine.enum(PATTERNS),
  corner: vine.enum(CORNERS),
  cornerColor: color().nullable(),
  frame: vine.enum(FRAMES),
  frameText: vine.string().trim().maxLength(FRAME_TEXT_MAX).nullable(),
  frameColor: color(),
})
