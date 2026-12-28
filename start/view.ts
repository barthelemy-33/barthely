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
import { appUrl, shortDomain } from '../app/utils/app_url.js'
import { googleEnabled } from '../app/utils/google_enabled.js'

const siteUrl = appUrl('')

// Le QR code d'exemple ouvre vraiment le site
edge.global('site', {
  host: shortDomain,
  qrCode: await QRCode.toDataURL(siteUrl, { width: 512, margin: 2 }),
})

edge.global('googleEnabled', googleEnabled)
