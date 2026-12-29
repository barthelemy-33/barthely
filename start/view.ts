/*
|--------------------------------------------------------------------------
| View file
|--------------------------------------------------------------------------
|
| Variables disponibles dans toutes les vues Edge.
|
*/

import edge from 'edge.js'
import QRCode from 'qrcode'
import { renderQrCode } from '#services/qr_code'
import { DEFAULT_STYLE } from '../app/utils/qr_svg.js'
import { appUrl, shortDomain } from '../app/utils/app_url.js'
import { googleEnabled } from '../app/utils/google_enabled.js'

const siteUrl = appUrl('')

// Le QR code d'exemple ouvre vraiment le site
edge.global('site', {
  host: shortDomain,
  url: siteUrl,
  qrCode: await QRCode.toDataURL(siteUrl, { width: 512, margin: 2 }),
  qrDesign: renderQrCode(siteUrl, {
    ...DEFAULT_STYLE,
    color: '#4531d9',
    pattern: 'rounded',
    corner: 'rounded',
    frame: 'label',
    frameColor: '#5a45ff',
  }),
})

edge.global('googleEnabled', googleEnabled)
