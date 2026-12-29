import User from '#models/user'
import {
  changePasswordValidator,
  createUserValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
} from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import ResetPasswordNotification from '#mails/reset_password_notification'
import mail from '@adonisjs/mail/services/main'
import { dropPendingUser, startVerification } from '#services/email_verification'
import { claimGuestLinks } from '#services/guest_links'
import { createLogin, endLogins, logIn, LOGIN_KEY, logOut } from '#services/logins'
import { availableUsername } from '#services/username'
import { createResetToken, hashResetToken } from '#services/reset_token'
import { forgotPasswordLimiter } from '#start/limiter'
import { appUrl } from '../utils/app_url.js'

export default class AuthController {
  // controlleur pour l'inscription
  async register({ request, response, session }: HttpContext) {
    await dropPendingUser(session)
    const data = await request.validateUsing(createUserValidator)
    const username = await availableUsername(data.email)
    const user = await User.create({ ...data, username })
    // Pas encore connecté : il doit d'abord taper le code reçu par email
    await startVerification(session, user)
    return response.json({ user, verifyEmail: true })
  }
  // Controlleur pour la connexion
  async login(ctx: HttpContext) {
    const { request, response, session } = ctx
    const { email, password } = request.only(['email', 'password'])

    let user: User
    try {
      user = await User.verifyCredentials(email, password)
    } catch {
      return response.unauthorized({ message: 'Email ou mot de passe incorrect' })
    }

    if (!user.emailVerifiedAt) {
      await startVerification(session, user)
      return response.forbidden({
        message: 'Confirme d’abord ton adresse email',
        verifyEmail: true,
      })
    }

    await logIn(ctx, user)
    await claimGuestLinks(session, user)
    return response.json({ user })
  }

  // Controlleur pour la deconnexion
  async logout(ctx: HttpContext) {
    await logOut(ctx)
    return ctx.response.json({ message: 'Déconnecté avec succès' })
  }

  // Controlleur qui va gerer la route de la generation d'un token

  async forgotPassword({ request, response }: HttpContext) {
    const { email } = await request.validateUsing(forgotPasswordValidator)
    // Compté même sans compte : la réponse ne révèle donc rien
    const asked = await forgotPasswordLimiter.increment(`forgot_${email.toLowerCase()}`)
    if (asked.consumed > asked.limit) {
      return response.tooManyRequests({
        message: 'Trop de demandes pour cette adresse, réessaie dans une heure',
      })
    }
    const user = await User.findBy('email', email)

    if (user) {
      const { token, hash } = createResetToken()
      user.resetToken = hash
      user.resetTokenExpiresAt = DateTime.now().plus({ hours: 1 })
      await user.save()

      // sendLater : la réponse n'attend pas l'envoi, qui trahirait l'existence du compte
      const resetLink = appUrl(`reset-password?token=${token}`)
      await mail.sendLater(new ResetPasswordNotification(user.email, resetLink))
    }

    // Même réponse dans tous les cas, pour ne pas révéler qui a un compte
    return response.json({
      message: 'Si un compte existe avec cet email, un lien vient de lui être envoyé',
    })
  }

  // controlleur d'expiration

  async resetPassword({ request, response }: HttpContext) {
    const { token, password } = await request.validateUsing(resetPasswordValidator)

    const user = await User.findBy('resetToken', hashResetToken(token))

    if (!user) {
      return response.badRequest({ message: "Ce lien n'est plus valable, demande-en un nouveau" })
    }

    if (!user.resetTokenExpiresAt || user.resetTokenExpiresAt < DateTime.now()) {
      return response.badRequest({ message: 'Ce lien a expiré, demande-en un nouveau' })
    }

    user.password = password
    user.resetToken = null
    user.resetTokenExpiresAt = null
    user.confirmEmail() // il a reçu notre email
    await user.save()
    await endLogins(user.id)

    return response.json({ message: 'Mot de passe mis à jour avec succès' })
  }

  // Tous les appareils sont déconnectés. Celui-ci reçoit une nouvelle connexion :
  // une copie de sa session actuelle ne marche donc plus non plus
  async changePassword({ request, response, auth, session }: HttpContext) {
    const user = auth.user!
    const { currentPassword, newPassword } = await request.validateUsing(changePasswordValidator)

    try {
      await User.verifyCredentials(user.email, currentPassword)
    } catch {
      return response.badRequest({ message: 'Mot de passe actuel incorrect' })
    }

    user.password = newPassword
    await user.save()
    await endLogins(user.id)
    session.put(LOGIN_KEY, await createLogin(user.id))

    return response.json({ message: 'Mot de passe mis à jour avec succès' })
  }
}
