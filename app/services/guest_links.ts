import type { HttpContext } from '@adonisjs/core/http'
import Url from '#models/url'
import type User from '#models/user'

const SESSION_KEY = 'guestUrlIds'
const MAX_LINKS = 50 // la session est un cookie : sa taille est limitée

// Retient dans la session un lien créé sans compte
export const rememberGuestLink = (session: HttpContext['session'], url: Url): void => {
  const ids: number[] = session.get(SESSION_KEY, [])
  session.put(SESSION_KEY, [...ids, url.id].slice(-MAX_LINKS))
}

// Rattache au compte les liens créés avant la connexion
export const claimGuestLinks = async (
  session: HttpContext['session'],
  user: User
): Promise<void> => {
  const ids: number[] = session.pull(SESSION_KEY, [])
  if (ids.length > 0) {
    // whereNull : un lien qui a déjà un propriétaire ne change jamais de compte
    await Url.query().whereIn('id', ids).whereNull('userId').update({ userId: user.id })
  }
}
