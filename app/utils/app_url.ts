import env from '#start/env'

// Adresse réelle du site : elle est dans les QR codes, les emails et les boutons « Copier »
export const appUrl = (path: string): string => {
  return `${env.get('APP_URL').replace(/\/+$/, '')}/${path}`
}

// Adresse contenue dans un QR code : « ?qr » permet de compter les scans à part
export const qrUrl = (code: string): string => `${appUrl(code)}?qr`

// Nom affiché dans les liens courts (SHORT_DOMAIN), ou celui du site par défaut
export const shortDomain = env.get('SHORT_DOMAIN') || new URL(env.get('APP_URL')).host

export const shortLabel = (code: string): string => `${shortDomain}/${code}`
