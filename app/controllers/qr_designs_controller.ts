import type { HttpContext } from '@adonisjs/core/http'
import Url from '#models/url'
import { detailsPath } from '#services/link_view'
import { qrModules, styleOf } from '#services/qr_code'
import { qrStyleValidator } from '#validators/qr_code'
import { qrUrl, shortLabel } from '../utils/app_url.js'
import {
  CORNERS,
  DEFAULT_STYLE,
  drawCorner,
  drawPattern,
  drawQrCode,
  FRAME_TEXT,
  FRAME_TEXT_MAX,
  FRAMES,
  isStyleReadable,
  PATTERNS,
} from '../utils/qr_svg.js'

const LABELS = {
  pattern: {
    square: 'Carrés',
    rounded: 'Arrondi',
    dots: 'Points',
    tiles: 'Mosaïque',
    lines: 'Lignes',
    columns: 'Colonnes',
  },
  corner: {
    square: 'Carré',
    rounded: 'Arrondi',
    circle: 'Rond',
    dot: 'Centre rond',
    leaf: 'Feuille',
  },
  frame: {
    none: 'Aucun',
    border: 'Bordure',
    below: 'Texte en bas',
    label: 'Étiquette',
    above: 'Texte en haut',
  },
}

// Assez foncées pour rester lisibles sur du blanc
const COLORS = {
  '#000000': 'Noir',
  '#c81e1e': 'Rouge',
  '#b45309': 'Orange',
  '#15803d': 'Vert',
  '#0369a1': 'Bleu',
  '#4531d9': 'Indigo',
  '#7e22ce': 'Violet',
  '#be185d': 'Rose',
}

const ICONS = {
  link: 'Lien',
  wifi: 'Wi-Fi',
  phone: 'Téléphone',
  mail: 'Email',
  cart: 'Boutique',
  pin: 'Adresse',
  heart: 'Cœur',
  music: 'Musique',
}

// Petits dessins des boutons
const SAMPLE = ['11011', '10110', '01101', '11001', '10111']
const inSample = (row: number, col: number) => SAMPLE[row]?.[col] === '1'
const svg = (size: number, content: string) =>
  `<svg viewBox="0 0 ${size} ${size}" class="size-full" aria-hidden="true">${content}</svg>`

const choices = {
  patterns: PATTERNS.map((id) => ({
    id,
    label: LABELS.pattern[id],
    svg: svg(5, drawPattern(inSample, 5, id, 'currentColor')),
  })),
  corners: CORNERS.map((id) => ({
    id,
    label: LABELS.corner[id],
    svg: svg(7, drawCorner(0, 0, id, 'currentColor')),
  })),
  frames: FRAMES.map((id) => ({
    id,
    label: LABELS.frame[id],
    image: `data:image/svg+xml,${encodeURIComponent(
      drawQrCode('0'.repeat(21 * 21), { ...DEFAULT_STYLE, frame: id })
    )}`,
  })),
  colors: COLORS,
  icons: ICONS,
}

// Personnalisation d'un QR code
export default class QrDesignsController {
  async edit({ params, view, auth }: HttpContext) {
    const url = await Url.query()
      .where('id', params.id)
      .where('userId', auth.user!.id)
      .where('isQr', true)
      .firstOrFail()

    return view.render('pages/qr_design', {
      id: url.id,
      label: url.title ?? shortLabel(url.shortUrl),
      backPath: detailsPath(url),
      modules: qrModules(qrUrl(url.shortUrl)),
      style: styleOf(url),
      choices,
      frameTextMax: FRAME_TEXT_MAX,
      frameTextDefault: FRAME_TEXT,
    })
  }

  async update({ params, request, response, auth }: HttpContext) {
    const url = await Url.find(params.id)
    if (!url) {
      return response.notFound({ message: '404' })
    }
    if (url.userId !== auth.user!.id) {
      return response.forbidden({ message: 'Ce lien ne vous appartient pas' })
    }

    const style = await request.validateUsing(qrStyleValidator)
    if (!isStyleReadable(style)) {
      return response.unprocessableEntity({
        message:
          'Le QR code serait difficile à lire : choisis des couleurs plus foncées sur un fond clair',
      })
    }

    await url
      .merge({
        qrColor: style.color,
        qrBackground: style.background,
        qrLogo: style.logo,
        qrPattern: style.pattern,
        qrCorner: style.corner,
        qrCornerColor: style.cornerColor,
        qrFrame: style.frame,
        qrFrameText: style.frameText,
        qrFrameColor: style.frameColor,
      })
      .save()
    return response.json(url)
  }
}
