import QRCode from 'qrcode'

export interface QrStyle {
  color: string
  background: string
  logo: string | null
}

// Marge vide autour du QR code, en modules (carrés) : la norme en demande 4
const MARGIN = 4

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
export const isReadable = (color: string, background: string): boolean => {
  return (luminance(background) + 0.05) / (luminance(color) + 0.05) >= MIN_CONTRAST
}

// QR code en SVG. Le niveau H corrige jusqu'à 30 % d'erreurs : le logo peut cacher le centre.
// Le groupe « logo » est toujours présent, pour que l'aperçu de la page puisse le remplir.
export const renderQrCode = (text: string, { color, background, logo }: QrStyle): string => {
  const { size, data } = QRCode.create(text, { errorCorrectionLevel: 'H' }).modules
  const total = size + MARGIN * 2

  let path = ''
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (data[row * size + col]) {
        path += `M${col + MARGIN} ${row + MARGIN}h1v1h-1z`
      }
    }
  }

  // Côté impair comme celui du QR code : le logo cache des modules entiers
  const box = Math.floor((size * 0.34 - 1) / 2) * 2 + 1
  const boxStart = (total - box) / 2
  const logoSize = box - 1
  const logoStart = (total - logoSize) / 2

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="1024" height="1024">
<rect id="background" width="${total}" height="${total}" fill="${background}"/>
<path id="code" fill="${color}" shape-rendering="crispEdges" d="${path}"/>
<g id="logo"${logo ? '' : ' display="none"'}>
<rect id="logo-background" x="${boxStart}" y="${boxStart}" width="${box}" height="${box}" fill="${background}"/>
<image x="${logoStart}" y="${logoStart}" width="${logoSize}" height="${logoSize}"${logo ? ` href="${logo}"` : ''}/>
</g>
</svg>`

  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
}
