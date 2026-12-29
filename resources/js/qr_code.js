// QR codes de « Mes liens » : personnalisation, aperçu et téléchargement en PNG
import { getErrorMessage, sendRequest } from './api.js'

const LOGO_SIZE = 256
const SVG_PREFIX = 'data:image/svg+xml;base64,'

const qrBox = document.getElementById('qrBox')
const qrForm = document.getElementById('qrForm')
const qrPreview = document.getElementById('qrPreview')
const qrColor = document.getElementById('qrColor')
const qrBackground = document.getElementById('qrBackground')
const qrLogo = document.getElementById('qrLogo')
const removeLogo = document.getElementById('removeLogo')
const qrError = document.getElementById('qrError')

// QR code en cours de personnalisation
let current = { id: null, svg: null }

function parseSvg(dataUrl) {
  const svg = atob(dataUrl.slice(SVG_PREFIX.length))
  return new DOMParser().parseFromString(svg, 'image/svg+xml')
}

function getLogo(svg) {
  return svg.querySelector('image').getAttribute('href')
}

async function loadImage(src) {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

// Applique les choix du formulaire à l'aperçu, sans attendre le serveur
function updatePreview() {
  const { svg } = current
  svg.getElementById('code').setAttribute('fill', qrColor.value)
  svg.getElementById('background').setAttribute('fill', qrBackground.value)
  svg.getElementById('logo-background').setAttribute('fill', qrBackground.value)
  qrPreview.src = SVG_PREFIX + btoa(new XMLSerializer().serializeToString(svg))
  removeLogo.classList.toggle('hidden', !getLogo(svg))
}

function setLogo(logo) {
  const group = current.svg.getElementById('logo')
  if (logo) {
    group.querySelector('image').setAttribute('href', logo)
    group.removeAttribute('display')
  } else {
    group.querySelector('image').removeAttribute('href')
    group.setAttribute('display', 'none')
  }
  updatePreview()
}

function showError(message) {
  qrError.textContent = message
  qrError.classList.remove('hidden')
}

// Réduit l'image choisie dans un carré de 256 px, en gardant ses proportions
async function resizeLogo(file) {
  const fileUrl = URL.createObjectURL(file)
  try {
    const image = await loadImage(fileUrl)
    // Certains SVG n'indiquent pas leur taille
    const width = image.naturalWidth || LOGO_SIZE
    const height = image.naturalHeight || LOGO_SIZE
    const scale = LOGO_SIZE / Math.max(width, height)

    const canvas = document.createElement('canvas')
    canvas.width = LOGO_SIZE
    canvas.height = LOGO_SIZE
    canvas
      .getContext('2d')
      .drawImage(
        image,
        (LOGO_SIZE - width * scale) / 2,
        (LOGO_SIZE - height * scale) / 2,
        width * scale,
        height * scale
      )
    return canvas.toDataURL('image/png')
  } finally {
    URL.revokeObjectURL(fileUrl)
  }
}

// Transforme le SVG en PNG de 1024 px. Le logo est dessiné à part, car Safari
// oublie parfois les images placées dans un SVG.
async function toPng(dataUrl) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1024
  const context = canvas.getContext('2d')
  context.drawImage(await loadImage(dataUrl), 0, 0, 1024, 1024)

  const svg = parseSvg(dataUrl)
  const logo = getLogo(svg)
  if (logo) {
    const unit = 1024 / svg.documentElement.viewBox.baseVal.width
    const frame = svg.getElementById('logo-background')
    const image = svg.querySelector('image')
    const area = (element) =>
      ['x', 'y', 'width', 'height'].map((name) => element.getAttribute(name) * unit)
    context.fillStyle = frame.getAttribute('fill')
    context.fillRect(...area(frame))
    context.drawImage(await loadImage(logo), ...area(image))
  }
  return canvas.toDataURL('image/png')
}

document.querySelectorAll('.qr-download').forEach((link) => {
  link.addEventListener('click', async (event) => {
    event.preventDefault()
    const download = document.createElement('a')
    try {
      download.href = await toPng(link.href)
      download.download = link.download.replace(/svg$/, 'png')
    } catch (err) {
      // Le SVG d'origine reste utilisable
      download.href = link.href
      download.download = link.download
    }
    download.click()
  })
})

document.querySelectorAll('.qr-btn').forEach((button) => {
  button.addEventListener('click', () => {
    const image = document.getElementById(`qr-${button.dataset.id}`)
    current = { id: button.dataset.id, svg: parseSvg(image.src) }
    qrColor.value = current.svg.getElementById('code').getAttribute('fill')
    qrBackground.value = current.svg.getElementById('background').getAttribute('fill')
    qrLogo.value = ''
    qrError.classList.add('hidden')
    updatePreview()
    qrBox.showModal()
  })
})

// « ?personnaliser=1 » ouvre la fenêtre. On nettoie l'adresse : elle ne se rouvre pas ensuite.
if (new URLSearchParams(window.location.search).has('personnaliser')) {
  window.history.replaceState(null, '', window.location.pathname)
  document.querySelector('.qr-btn')?.click()
}

if (qrForm) {
  qrColor.addEventListener('input', updatePreview)
  qrBackground.addEventListener('input', updatePreview)

  qrLogo.addEventListener('change', async () => {
    const [file] = qrLogo.files
    if (!file) {
      return
    }
    qrError.classList.add('hidden')
    try {
      setLogo(await resizeLogo(file))
    } catch (err) {
      showError('Impossible de lire cette image, essaie un fichier PNG ou JPG')
    }
  })

  removeLogo.addEventListener('click', () => {
    qrLogo.value = ''
    setLogo(null)
    qrLogo.focus()
  })

  document.getElementById('cancelQr').addEventListener('click', () => qrBox.close())

  qrForm.addEventListener('submit', async (event) => {
    event.preventDefault()
    qrError.classList.add('hidden')
    try {
      const response = await sendRequest(`/urls/${current.id}/qr`, 'PUT', {
        color: qrColor.value,
        background: qrBackground.value,
        logo: getLogo(current.svg),
      })
      if (response.ok) {
        window.location.reload()
      } else {
        showError(await getErrorMessage(response))
      }
    } catch (err) {
      showError('Une erreur est survenue, veuillez réessayer')
    }
  })
}
