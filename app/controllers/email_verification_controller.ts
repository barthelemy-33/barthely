import type { HttpContext } from '@adonisjs/core/http'
import { checkEmailCode, findPendingUser, sendEmailCode } from '#services/email_verification'
import { claimGuestLinks } from '#services/guest_links'
import { logIn } from '#services/logins'
import { emailCodeValidator } from '#validators/user'

const NO_ACCOUNT = { message: 'Connecte-toi pour recevoir un code' }

export default class EmailVerificationController {
  // Page où l'on tape le code reçu par email
  async show({ session, view, response }: HttpContext) {
    const user = await findPendingUser(session)
    if (!user) {
      return response.redirect('/login')
    }
    return view.render('pages/verify_email', { email: user.email })
  }

  // Le bon code confirme l'adresse et connecte l'utilisateur
  async verify(ctx: HttpContext) {
    const { request, response, session } = ctx
    const { code } = await request.validateUsing(emailCodeValidator)
    const user = await findPendingUser(session)
    if (!user) {
      return response.badRequest(NO_ACCOUNT)
    }

    const error = await checkEmailCode(session, user, code)
    if (error) {
      return response.unprocessableEntity({ message: error })
    }
    await logIn(ctx, user)
    await claimGuestLinks(session, user)
    return response.json({ user })
  }

  async resend({ response, session }: HttpContext) {
    const user = await findPendingUser(session)
    if (!user) {
      return response.badRequest(NO_ACCOUNT)
    }
    if (!(await sendEmailCode(user))) {
      return response.tooManyRequests({ message: 'Trop de codes envoyés, réessaie dans une heure' })
    }
    return response.json({ message: 'Un nouveau code vient de partir' })
  }
}
