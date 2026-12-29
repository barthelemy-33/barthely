// Page « Personnaliser le QR code » : aperçu en direct et enregistrement
import { DEFAULT_STYLE, drawQrCode, FRAME_TEXT, isStyleReadable } from '../../app/utils/qr_svg.ts'
import { getErrorMessage, sendRequest } from './api.js'
import { loadImage } from './qr_code.js'

const LOGO_SIZE = 256

const form = document.getElementById('designForm')
const fields = form.elements
const preview = document.getElementById('designPreview')
const error = document.getElementById('designError')
const centerImage = document.getElementById('centerImage')
const centerText = document.getElementById('centerText')
const presets = document.querySelectorAll('.preset')

let logo = document.getElementById('currentLogo')?.src ?? null
let uploadedLogo = null
let lastColor = fields.color.value

function show(id, isVisible) {
  document.getElementById(id).classList.toggle('hidden', !isVisible)
}

function showError(message) {
  error.textContent = message
  show('designError', Boolean(message))
}

function getStyle() {
  return {
    color: fields.color.value,
    background: fields.background.value,
    logo,
    pattern: fields.pattern.value,
    corner: fields.corner.value,
    cornerColor: fields.sameCorner.checked ? null : fields.cornerColor.value,
    frame: fields.frame.value,
    frameText: fields.frameText.value.trim() || null,
    frameColor: fields.frameColor.value,
  }
}

function createCanvas() {
  const canvas = document.createElement('canvas')
  canvas.width = LOGO_SIZE
  canvas.height = LOGO_SIZE
  return { canvas, context: canvas.getContext('2d') }
}

// Dessine une image dans un carré de 256 px, en gardant ses proportions
async function drawLogo(src) {
  const image = await loadImage(src)
  // Certains SVG n'indiquent pas leur taille
  const width = image.naturalWidth || LOGO_SIZE
  const height = image.naturalHeight || LOGO_SIZE
  const scale = LOGO_SIZE / Math.max(width, height)
  const { canvas, context } = createCanvas()
  context.drawImage(
    image,
    (LOGO_SIZE - width * scale) / 2,
    (LOGO_SIZE - height * scale) / 2,
    width * scale,
    height * scale
  )
  return canvas.toDataURL('image/png')
}

// Un mot par ligne, aussi grand que possible
function drawTextLogo(text, color) {
  const lines = text.trim().split(/\s+/)
  const { canvas, context } = createCanvas()
  const setSize = (size) => {
    context.font = `700 ${size}px Arial, Helvetica, sans-serif`
  }
  setSize(100)
  const widest = Math.max(...lines.map((line) => context.measureText(line).width))
  const size = Math.min((100 * LOGO_SIZE) / widest, LOGO_SIZE / lines.length / 1.1)
  setSize(size)
  context.fillStyle = color
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  lines.forEach((line, index) => {
    const y = LOGO_SIZE / 2 + (index - (lines.length - 1) / 2) * size * 1.1
    context.fillText(line, LOGO_SIZE / 2, y)
  })
  return canvas.toDataURL('image/png')
}

function drawIconLogo(center, color) {
  const tile = form.querySelector(`input[value="${center}"]`).parentElement
  const icon = tile.querySelector('svg').cloneNode(true)
  icon.setAttribute('stroke', color)
  icon.setAttribute('width', LOGO_SIZE)
  icon.setAttribute('height', LOGO_SIZE)
  const svg = new XMLSerializer().serializeToString(icon)
  return drawLogo(`data:image/svg+xml,${encodeURIComponent(svg)}`)
}

async function getLogo() {
  const center = fields.center.value
  if (center === 'current') {
    return document.getElementById('currentLogo').src
  }
  if (center === 'image') {
    return uploadedLogo
  }
  if (center === 'text') {
    return centerText.value.trim() ? drawTextLogo(centerText.value, fields.color.value) : null
  }
  return center.startsWith('icon-') ? drawIconLogo(center, fields.color.value) : null
}

async function update() {
  // Le cadre et les coins suivent la couleur du code, sauf si on leur en a donné une autre
  const color = fields.color.value
  for (const name of ['frameColor', 'cornerColor']) {
    if (fields[name].value === lastColor) {
      fields[name].value = color
    }
  }
  lastColor = color

  const center = fields.center.value
  const frame = fields.frame.value
  show('centerImageField', center === 'image')
  show('centerTextField', center === 'text')
  show('cornerColorField', !fields.sameCorner.checked)
  show('frameTextField', !['none', 'border'].includes(frame))
  show('frameColorField', frame !== 'none')
  presets.forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.color === color))
  })

  const nextLogo = await getLogo()
  // Un autre choix a été fait pendant le dessin du logo
  if (center !== fields.center.value || color !== fields.color.value) {
    return
  }
  logo = nextLogo
  const style = getStyle()
  const svg = drawQrCode(form.dataset.modules, style)
  preview.src = `data:image/svg+xml,${encodeURIComponent(svg)}`
  preview.alt = ['none', 'border'].includes(frame)
    ? 'Aperçu du QR code'
    : `Aperçu du QR code, avec le texte « ${style.frameText ?? FRAME_TEXT} »`
  show('designWarning', !isStyleReadable(style))
}

form.addEventListener('input', (event) => {
  if (event.target !== centerImage) {
    showError('')
    update()
  }
})

centerImage.addEventListener('change', async () => {
  const [file] = centerImage.files
  if (!file) {
    return
  }
  const fileUrl = URL.createObjectURL(file)
  try {
    uploadedLogo = await drawLogo(fileUrl)
    showError('')
  } catch (err) {
    showError('Impossible de lire cette image, essaie un fichier PNG ou JPG')
  } finally {
    URL.revokeObjectURL(fileUrl)
  }
  update()
})

presets.forEach((button) => {
  button.addEventListener('click', () => {
    fields.color.value = button.dataset.color
    update()
  })
})

document.getElementById('designReset').addEventListener('click', () => {
  for (const name of ['color', 'background', 'pattern', 'corner', 'frame', 'frameColor']) {
    fields[name].value = DEFAULT_STYLE[name]
  }
  fields.cornerColor.value = DEFAULT_STYLE.color
  fields.sameCorner.checked = true
  fields.center.value = 'none'
  fields.frameText.value = ''
  lastColor = DEFAULT_STYLE.color
  showError('')
  update()
})

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  const button = form.querySelector('button[type="submit"]')
  button.disabled = true
  try {
    await update()
    const response = await sendRequest(`/urls/${form.dataset.id}/qr`, 'PUT', getStyle())
    if (response.ok) {
      window.location.href = form.dataset.back
      return
    }
    showError(await getErrorMessage(response))
  } catch (err) {
    showError('Une erreur est survenue, veuillez réessayer')
  }
  button.disabled = false
})

update()
