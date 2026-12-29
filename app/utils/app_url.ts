import env from '#start/env'

// Adresse réelle du site : elle est dans les QR codes, les emails et les boutons « Copier »
export const appUrl = (path: string): string => {
  return `${env.get('APP_URL').replace(/\/+$/, '')}/${path}`
}

// Adresse contenue dans un QR code : « ?qr » permet de compter les scans à part
export const qrUrl = (code: string): string => `${appUrl(code)}?qr`

// Nom affiché dans les liens courts
export const siteHost = new URL(env.get('APP_URL')).host

const hostnameOf = (address: string): string => {
  if (!URL.canParse(address)) {
    return ''
  }
  return new URL(address).hostname.replace(/\.$/, '').replace(/^www\./, '')
}

const siteHostname = hostnameOf(env.get('APP_URL'))
// Adresse donnée par Render : elle marche encore quand APP_URL devient un autre domaine
const renderHostname = hostnameOf(env.get('RENDER_EXTERNAL_URL', ''))

// Vrai si l'adresse ouvre Barthely, avec ou sans « www. », ou par son ancienne adresse
export const isOwnSite = (address: string): boolean => {
  const hostname = hostnameOf(address)
  return hostname !== '' && [siteHostname, renderHostname].includes(hostname)
}

export const isOldHostname = (hostname: string | null): boolean => {
  return renderHostname !== siteHostname && hostname === renderHostname
}

export const shortLabel = (code: string): string => `${siteHost}/${code}`
