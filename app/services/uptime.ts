import env from '#start/env'
import logger from '@adonisjs/core/services/logger'
import { DateTime } from 'luxon'

const API_URL = 'https://api.uptimerobot.com/v3'
const CACHE_MINUTES = 10
const TIMEOUT_MS = 3000

let cache: { value: number; expiresAt: DateTime } | null = null

export const uptimeEnabled = Boolean(
  env.get('UPTIMEROBOT_API_KEY') && env.get('UPTIMEROBOT_MONITOR_ID')
)

// Disponibilité du site sur 30 jours, en %. L'app ne peut pas savoir quand elle est arrêtée :
// UptimeRobot la surveille de l'extérieur. Renvoie null si la mesure n'est pas disponible.
export const fetchUptime = async (
  apiKey: string,
  monitorId: number,
  baseUrl = API_URL
): Promise<number | null> => {
  const from = DateTime.utc().minus({ days: 30 }).toISO({ suppressMilliseconds: true })
  try {
    const response = await fetch(`${baseUrl}/monitors/${monitorId}/stats/uptime?from=${from}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) {
      logger.warn({ status: response.status }, 'Disponibilité non reçue')
      return null
    }
    const { uptime } = (await response.json()) as { uptime?: unknown }
    return typeof uptime === 'number' ? uptime : null
  } catch (err) {
    logger.warn({ err }, 'Disponibilité non reçue')
    return null
  }
}

export const getUptime = async (): Promise<number | null> => {
  if (!uptimeEnabled) {
    return null
  }
  if (cache && cache.expiresAt > DateTime.utc()) {
    return cache.value
  }
  const value = await fetchUptime(
    env.get('UPTIMEROBOT_API_KEY')!,
    env.get('UPTIMEROBOT_MONITOR_ID')!
  )
  if (value !== null) {
    cache = { value, expiresAt: DateTime.utc().plus({ minutes: CACHE_MINUTES }) }
  }
  return value
}
