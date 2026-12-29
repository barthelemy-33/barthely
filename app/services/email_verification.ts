import { randomInt } from 'node:crypto'
import type { HttpContext } from '@adonisjs/core/http'
import hash from '@adonisjs/core/services/hash'
import mail from '@adonisjs/mail/services/main'
import { DateTime } from 'luxon'
import VerifyEmailNotification from '#mails/verify_email_notification'
import User from '#models/user'
import { emailCodeLimiter, sendCodeLimiter } from '#start/limiter'

export const CODE_MINUTES = 15
const SESSION_KEY = 'pendingUserId'

// Envoie un nouveau code, qui remplace l'ancien. Répond « false » après trop d'envois.
export const sendEmailCode = async (user: User): Promise<boolean> => {
  const key = `send_code_${user.id}`
  const sent = await sendCodeLimiter.increment(key)
  if (sent.consumed > sent.limit) {
    return false
  }

  const code = String(randomInt(1_000_000)).padStart(6, '0')
  user.emailCode = await hash.make(code)
  user.emailCodeExpiresAt = DateTime.now().plus({ minutes: CODE_MINUTES })
  await user.save()
  await emailCodeLimiter.delete(`email_code_${user.id}`)
  await mail.sendLater(new VerifyEmailNotification(user.email, code))
  return true
}

const hasValidCode = (user: User): boolean =>
  Boolean(user.emailCode && user.emailCodeExpiresAt && user.emailCodeExpiresAt > DateTime.now())

// Retient qui doit confirmer son email, sans le connecter
export const startVerification = async (
  session: HttpContext['session'],
  user: User
): Promise<void> => {
  session.put(SESSION_KEY, user.id)
  if (!hasValidCode(user)) {
    await sendEmailCode(user)
  }
}

export const findPendingUser = async (session: HttpContext['session']): Promise<User | null> => {
  const id = session.get(SESSION_KEY)
  return id ? User.query().where('id', id).whereNull('emailVerifiedAt').first() : null
}

// Recommencer l'inscription (adresse mal écrite) libère l'email et le nom choisis.
// Un compte non confirmé n'a jamais été connecté : il est vide.
export const dropPendingUser = async (session: HttpContext['session']): Promise<void> => {
  const user = await findPendingUser(session)
  await user?.delete()
  session.forget(SESSION_KEY)
}

// Confirme l'adresse si le code est bon ; sinon répond avec le message d'erreur
export const checkEmailCode = async (
  session: HttpContext['session'],
  user: User,
  code: string
): Promise<string | null> => {
  if (!hasValidCode(user)) {
    return 'Ce code a expiré, demande un nouveau code'
  }
  // Compté avant la vérification : des essais envoyés en même temps ne passent pas la limite
  const attempts = await emailCodeLimiter.increment(`email_code_${user.id}`)
  if (attempts.consumed > attempts.limit) {
    return 'Trop d’erreurs, demande un nouveau code'
  }
  if (!(await hash.verify(user.emailCode!, code))) {
    return 'Code incorrect'
  }

  user.confirmEmail()
  await user.save()
  session.forget(SESSION_KEY)
  return null
}
