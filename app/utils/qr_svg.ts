// Dessin d'un QR code en SVG. Partagé par le serveur et par l'aperçu de la page de personnalisation.

export const PATTERNS = ['square', 'rounded', 'dots', 'tiles', 'lines', 'columns'] as const
export const CORNERS = ['square', 'rounded', 'circle', 'dot', 'leaf'] as const
export const FRAMES = ['none', 'border', 'below', 'label', 'above'] as const
export const FRAME_TEXT = 'SCANNE-MOI'
export const FRAME_TEXT_MAX = 20

export interface QrStyle {
  color: string
  background: string
  logo: string | null
  pattern: (typeof PATTERNS)[number]
  corner: (typeof CORNERS)[number]
  cornerColor: string | null // null : comme le code
  frame: (typeof FRAMES)[number]
  frameText: string | null // null : FRAME_TEXT
  frameColor: string
}

export const DEFAULT_STYLE: QrStyle = {
  color: '#000000',
  background: '#ffffff',
  logo: null,
  pattern: 'square',
  corner: 'square',
  cornerColor: null,
  frame: 'none',
  frameText: null,
  frameColor: '#000000',
}

type IsDark = (row: number, col: number) => boolean

// Marge vide autour du QR code, en modules (carrés) : la norme en demande 4
const MARGIN = 4
const BORDER = 2
const TEXT_HEIGHT = 8
const FINDER = 7 // les trois grands repères, dans les coins

// Contraste minimum entre le code et le fond pour qu'un téléphone le lise bien
const MIN_CONTRAST = 4

const luminance = (hex: string): number => {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

// Un QR code se lit si le code est nettement plus foncé que le fond
export const isReadable = (color: string, background: string): boolean =>
  (luminance(background) + 0.05) / (luminance(color) + 0.05) >= MIN_CONTRAST

// Toutes les couleurs visibles doivent se lire sur le fond
export const isStyleReadable = (style: Omit<QrStyle, 'logo'>): boolean =>
  [style.color, style.cornerColor ?? style.color]
    .concat(style.frame === 'none' ? [] : style.frameColor)
    .every((color) => isReadable(color, style.background))

// Rectangle dont chaque coin a son arrondi : haut gauche, haut droit, bas droit, bas gauche
const box = (x: number, y: number, size: number, radii: number[]): string => {
  const [a, b, c, d] = radii
  const arc = (radius: number, dx: number, dy: number) =>
    radius ? `a${radius} ${radius} 0 0 1 ${dx} ${dy}` : ''
  return (
    `M${x + a} ${y}h${size - a - b}${arc(b, b, b)}v${size - b - c}${arc(c, -c, c)}` +
    `h${c + d - size}${arc(d, -d, -d)}v${d + a - size}${arc(a, a, -a)}z`
  )
}

// Les modules (petits carrés), sans les trois grands repères
export const drawPattern = (
  isDark: IsDark,
  size: number,
  pattern: QrStyle['pattern'],
  color: string,
  offset = 0
): string => {
  const cells: [number, number][] = []
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (isDark(row, col)) {
        cells.push([row, col])
      }
    }
  }
  const stroke = (path: string, width: number) =>
    `<path d="${path}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`
  const center = (value: number) => value + offset + 0.5

  // Un trait très court à bouts ronds donne un point
  if (pattern === 'dots') {
    return stroke(cells.map(([row, col]) => `M${center(col)} ${center(row)}h.01`).join(''), 1)
  }
  if (pattern === 'lines' || pattern === 'columns') {
    const isLine = pattern === 'lines'
    const path = cells.map(([row, col]) => {
      const [stepRow, stepCol] = isLine ? [0, 1] : [1, 0]
      if (isDark(row - stepRow, col - stepCol)) {
        return ''
      }
      let length = 0
      while (isDark(row + stepRow * (length + 1), col + stepCol * (length + 1))) {
        length++
      }
      return `M${center(col)} ${center(row)}${isLine ? 'h' : 'v'}${length || 0.01}`
    })
    return stroke(path.join(''), 0.9)
  }

  const path = cells.map(([row, col]) => {
    const [x, y] = [col + offset, row + offset]
    if (pattern === 'tiles') {
      return `M${x + 0.07} ${y + 0.07}h.86v.86h-.86z`
    }
    if (pattern === 'rounded') {
      const [top, right, bottom, left] = [
        isDark(row - 1, col),
        isDark(row, col + 1),
        isDark(row + 1, col),
        isDark(row, col - 1),
      ]
      const radius = (one: boolean, two: boolean) => (one || two ? 0 : 0.5)
      return box(x, y, 1, [
        radius(top, left),
        radius(top, right),
        radius(bottom, right),
        radius(bottom, left),
      ])
    }
    return `M${x} ${y}h1v1h-1z`
  })
  const crisp = pattern === 'square' ? ' shape-rendering="crispEdges"' : ''
  return `<path d="${path.join('')}" fill="${color}"${crisp}/>`
}

// Arrondis du contour et du centre d'un repère
const CORNER_RADII: Record<QrStyle['corner'], { outer: number[]; inner: number[] }> = {
  square: { outer: [0, 0, 0, 0], inner: [0, 0, 0, 0] },
  rounded: { outer: [2, 2, 2, 2], inner: [0.8, 0.8, 0.8, 0.8] },
  circle: { outer: [3.5, 3.5, 3.5, 3.5], inner: [1.5, 1.5, 1.5, 1.5] },
  dot: { outer: [0, 0, 0, 0], inner: [1.2, 1.2, 1.2, 1.2] },
  leaf: { outer: [2.5, 0, 2.5, 0], inner: [1, 0, 1, 0] },
}

export const drawCorner = (
  x: number,
  y: number,
  corner: QrStyle['corner'],
  color: string
): string => {
  const { outer, inner } = CORNER_RADII[corner]
  const hole = outer.map((radius) => Math.max(radius - 1, 0))
  const path = box(x, y, 7, outer) + box(x + 1, y + 1, 5, hole) + box(x + 2, y + 2, 3, inner)
  return `<path d="${path}" fill="${color}" fill-rule="evenodd"/>`
}

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

// Largeur approchée d'une lettre, par rapport à sa hauteur
const letterWidth = (letter: string): number => {
  if (/[MW@%]/.test(letter)) return 0.95
  if (/[IJijlft.,:;!|' ]/.test(letter)) return 0.36
  return /[\p{Ll}\d<>-]/u.test(letter) ? 0.57 : 0.72
}

const drawText = (value: string, width: number, y: number, color: string): string => {
  // Un caractère invisible rendrait le SVG invalide
  const text = value.replace(/\p{C}/gu, '')
  const ratio = [...text].reduce((sum, letter) => sum + letterWidth(letter), 0) || 1
  const fontSize = Math.min(TEXT_HEIGHT * 0.72, (width - 2) / ratio)
  const round = (number: number) => Math.round(number * 100) / 100
  const escaped = text.replace(/[&<>"']/g, (character) => ENTITIES[character])
  // textLength : le texte tient dans le cadre quelle que soit la police de l'appareil
  return `<text x="${width / 2}" y="${round(y + fontSize * 0.36)}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${round(fontSize)}" textLength="${round(ratio * fontSize)}" lengthAdjust="spacingAndGlyphs" fill="${color}">${escaped}</text>`
}

// Cadre autour du QR code, qui garde toujours son coin en haut à gauche en (0, 0)
const drawFrame = (total: number, style: QrStyle) => {
  const { frame, frameColor, background } = style
  const full = total + BORDER * 2
  const rect = (x: number, y: number, width: number, height: number, fill: string, rx = 0) =>
    `<rect x="${x}" y="${y}" width="${width}" height="${height}"${rx ? ` rx="${rx}"` : ''} fill="${fill}"/>`

  if (frame === 'none') {
    return { view: [0, 0, total, total], markup: rect(0, 0, total, total, background) }
  }
  const top = frame === 'above' ? -BORDER - TEXT_HEIGHT : -BORDER
  const height = frame === 'border' ? full : full + TEXT_HEIGHT
  const view = [-BORDER, top, full, height]
  const text = style.frameText || FRAME_TEXT
  const isLabel = frame === 'label'
  let markup = ''
  if (frame === 'below' || frame === 'above') {
    markup += rect(-BORDER, top, full, height, background, 3)
  }
  markup += rect(-BORDER, -BORDER, full, isLabel ? height : full, frameColor, 3)
  markup += rect(0, 0, total, total, background, 1.5)
  if (frame !== 'border') {
    const middle = {
      above: -BORDER - TEXT_HEIGHT / 2,
      below: total + BORDER + TEXT_HEIGHT / 2,
      label: total + (BORDER + TEXT_HEIGHT) / 2,
    }[frame]
    markup += drawText(text, total, middle, isLabel ? background : frameColor)
  }
  return { view, markup }
}

// « modules » : une ligne de 0 et de 1, rangée après rangée
export const drawQrCode = (modules: string, style: QrStyle): string => {
  const size = Math.sqrt(modules.length)
  const total = size + MARGIN * 2
  const last = size - FINDER
  const isDark: IsDark = (row, col) => {
    const isInside = row >= 0 && col >= 0 && row < size && col < size
    const isFinder =
      (row < FINDER && (col < FINDER || col >= last)) || (row >= last && col < FINDER)
    return isInside && !isFinder && modules[row * size + col] === '1'
  }
  const { view, markup } = drawFrame(total, style)
  const cornerColor = style.cornerColor ?? style.color
  const corners = [
    [MARGIN, MARGIN],
    [MARGIN + last, MARGIN],
    [MARGIN, MARGIN + last],
  ].map(([x, y]) => drawCorner(x, y, style.corner, cornerColor))

  // Côté impair comme celui du QR code : le logo cache des modules entiers
  const logoBox = Math.floor((size * 0.34 - 1) / 2) * 2 + 1
  const boxStart = (total - logoBox) / 2
  const logoSize = logoBox - 1
  const logoStart = (total - logoSize) / 2
  const logo = style.logo
    ? `<rect id="logo-background" x="${boxStart}" y="${boxStart}" width="${logoBox}" height="${logoBox}" fill="${style.background}"/>
<image x="${logoStart}" y="${logoStart}" width="${logoSize}" height="${logoSize}" href="${style.logo}"/>`
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view.join(' ')}" width="1024" height="${Math.round((1024 * view[3]) / view[2])}">
${markup}
${drawPattern(isDark, size, style.pattern, style.color, MARGIN)}
${corners.join('')}
${logo}
</svg>`
}
