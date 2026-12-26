import User from '#models/user'
import {
  changePasswordValidator,
  createUserValidator,
  resetPasswordValidator,
} from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'
import string from '@adonisjs/core/helpers/string'
import { DateTime } from 'luxon'
import ResetPasswordNotification from '#mails/reset_password_notification'
import mail from '@adonisjs/mail/services/main'
import { claimGuestLinks } from '#services/guest_links'
import { appUrl } from '../utils/app_url.js'

export default class AuthController {
  // controlleur pour l'inscription
  async register({ request, response, auth, session }: HttpContext) {
    const data = await request.validateUsing(createUserValidator)
    const user = await User.create(data)
    await auth.use('web').login(user)
    await claimGuestLinks(session, user)
    return response.json({ user })
  }
  // Controlleur pour la connexion
  async login({ request, response, auth, session }: HttpContext) {
    const { email, password } = request.only(['email', 'password'])

    let user: User
    try {
      user = await User.verifyCredentials(email, password)
    } catch {
      return response.unauthorized({ message: 'Identifiants invalides' })
    }

    await auth.use('web').login(user)
    await claimGuestLinks(session, user)
    return response.json({ user })
  }

  // Controlleur pour la deconnexion
  async logout({ response, auth }: HttpContext) {
    await auth.use('web').logout()
    return response.json({ message: 'Déconnecté avec succès' })
  }

  // Controlleur qui va gerer la route de la generation d'un token

  async forgotPassword({ request, response }: HttpContext) {
    const email = request.input('email')
    const user = await User.findBy('email', email)

    if (!user) {
      return response.notFound({ message: 'Aucun compte avec cet email' })
    }

    const token = string.generateRandom(32)
    user.resetToken = token
    user.resetTokenExpiresAt = DateTime.now().plus({ hours: 1 })
    await user.save()

    const resetLink = appUrl(`reset-password?token=${token}`)
    await mail.send(new ResetPasswordNotification(user.email, resetLink))

    return response.json({
      message: 'Un lien de réinitialisation a été généré (voir la console du serveur)',
    })
  }

  // controlleur d'expiration

  async resetPassword({ request, response }: HttpContext) {
    const { token, password } = await request.validateUsing(resetPasswordValidator)

    const user = await User.findBy('resetToken', token)

    if (!user) {
      return response.badRequest({ message: 'Jeton invalide' })
    }

    if (!user.resetTokenExpiresAt || user.resetTokenExpiresAt < DateTime.now()) {
      return response.badRequest({ message: 'Jeton expiré' })
    }

    user.password = password
    user.resetToken = null
    user.resetTokenExpiresAt = null
    await user.save()

    return response.json({ message: 'Mot de passe mis à jour avec succès' })
  }

  async changePassword({ request, response, auth }: HttpContext) {
    const user = auth.user!
    const { currentPassword, newPassword } = await request.validateUsing(changePasswordValidator)

    try {
      await User.verifyCredentials(user.email, currentPassword)
    } catch {
      return response.badRequest({ message: 'Mot de passe actuel incorrect' })
    }

    user.password = newPassword
    await user.save()

    return response.json({ message: 'Mot de passe mis à jour avec succès' })
  }
}
