// Téléchargement des QR codes en PNG
const SVG_PREFIX = 'data:image/svg+xml;base64,'
const PNG_WIDTH = 1024

export async function loadImage(src) {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

// Transforme le SVG en PNG. Le logo est dessiné à part, car Safari
// oublie parfois les images placées dans un SVG.
async function toPng(dataUrl) {
  const text = atob(dataUrl.slice(SVG_PREFIX.length))
  const svg = new DOMParser().parseFromString(text, 'image/svg+xml')
  // Avec un cadre, le SVG n'est pas carré et ne commence pas en (0, 0)
  const view = svg.documentElement.viewBox.baseVal
  const unit = PNG_WIDTH / view.width

  const canvas = document.createElement('canvas')
  canvas.width = PNG_WIDTH
  canvas.height = Math.round(view.height * unit)
  const context = canvas.getContext('2d')
  context.drawImage(await loadImage(dataUrl), 0, 0, canvas.width, canvas.height)

  const logo = svg.querySelector('image')
  if (logo) {
    const frame = svg.getElementById('logo-background')
    const area = (element) => {
      const [x, y, width, height] = ['x', 'y', 'width', 'height'].map((name) =>
        Number(element.getAttribute(name))
      )
      return [(x - view.x) * unit, (y - view.y) * unit, width * unit, height * unit]
    }
    context.fillStyle = frame.getAttribute('fill')
    context.fillRect(...area(frame))
    context.drawImage(await loadImage(logo.getAttribute('href')), ...area(logo))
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
