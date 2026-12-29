import QRCode from 'qrcode'
import type Url from '#models/url'
import { drawQrCode, type QrStyle } from '../utils/qr_svg.js'

// Les carrés du QR code, en une ligne de 0 et de 1.
// Le niveau H corrige jusqu'à 30 % d'erreurs : le logo peut cacher le centre.
export const qrModules = (text: string): string =>
  Array.from(QRCode.create(text, { errorCorrectionLevel: 'H' }).modules.data, (dark) =>
    dark ? '1' : '0'
  ).join('')

export const styleOf = (url: Url): QrStyle => ({
  color: url.qrColor,
  background: url.qrBackground,
  logo: url.qrLogo,
  pattern: url.qrPattern,
  corner: url.qrCorner,
  cornerColor: url.qrCornerColor,
  frame: url.qrFrame,
  frameText: url.qrFrameText,
  frameColor: url.qrFrameColor,
})

export const renderQrCode = (text: string, style: QrStyle): string =>
  `data:image/svg+xml;base64,${Buffer.from(drawQrCode(qrModules(text), style)).toString('base64')}`
