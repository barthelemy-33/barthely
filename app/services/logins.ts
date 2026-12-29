import { randomUUID } from 'node:crypto'
import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import type User from '#models/user'

// La session est un cookie : seule, elle marcherait encore après une déconnexion.
// La base retient donc les connexions, et uniquement elles : un simple visiteur n'y écrit rien.
export const LOGIN_KEY = 'loginId'
const LOGIN_MINUTES = 120 // sans activité, comme le cookie de session
const REFRESH_MINUTES = 10 // évite une écriture à chaque page

const expiry = () => DateTime.now().plus({ minutes: LOGIN_MINUTES })

export const createLogin = async (userId: number): Promise<string> => {
  const id = randomUUID()
  await db.from('logins').where('expires_at', '<', DateTime.now().toSQL()).delete()
  await db.table('logins').insert({ id, user_id: userId, expires_at: expiry().toSQL() })
  await markReturn(userId)
  return id
}

export const logIn = async ({ auth, session }: HttpContext, user: User): Promise<void> => {
  await auth.use('web').login(user)
  session.put(LOGIN_KEY, await createLogin(user.id))
}

export const logOut = async ({ auth, session }: HttpContext): Promise<void> => {
  const id = session.pull(LOGIN_KEY)
  if (id) {
    await db.from('logins').where('id', id).delete()
  }
  await auth.use('web').logout()
}

// Vrai si cette connexion existe encore ; la prolonge si la personne est active
export const isLoginActive = async (id: string, userId: number): Promise<boolean> => {
  const login = await db
    .from('logins')
    .where({ id, user_id: userId })
    .where('expires_at', '>', DateTime.now().toSQL())
    .first()
  if (!login) {
    return false
  }
  const refreshAt = expiry().minus({ minutes: REFRESH_MINUTES })
  if (login.expires_at < refreshAt.toJSDate()) {
    await db.from('logins').where('id', id).update({ expires_at: expiry().toSQL() })
    await markReturn(userId)
  }
  return true
}

// Retient une seule chose : la personne est revenue entre 7 et 14 jours après son inscription
const markReturn = async (userId: number): Promise<void> => {
  await db.rawQuery(
    `UPDATE users SET returned_next_week = true
     WHERE id = ? AND returned_next_week = false
       AND created_at <= now() - interval '7 days'
       AND created_at > now() - interval '14 days'`,
    [userId]
  )
}

// Déconnecte tous les appareils
export const endLogins = async (userId: number): Promise<void> => {
  await db.from('logins').where('user_id', userId).delete()
}
