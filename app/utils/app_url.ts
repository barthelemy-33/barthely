import env from '#start/env'

// Construit une adresse complète à partir de APP_URL (voir le fichier .env)
export const appUrl = (path: string): string => {
  return `${env.get('APP_URL').replace(/\/+$/, '')}/${path}`
}
