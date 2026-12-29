import type { HttpContext } from '@adonisjs/core/http'
import { claimGuestLinks } from '#services/guest_links'
import {
  findOrCreateGoogleUser,
  linkGoogleAccount,
  type GoogleProfile,
} from '#services/google_account'
import { logIn } from '#services/logins'

const SIGNUP_KEY = 'googleSignup'

export default class GoogleAuthController {
  // Envoie l'utilisateur sur la page de connexion de Google
  async redirect({ ally, request, session }: HttpContext) {
    // Retenu dans la session, car Google ne nous rend pas ce choix
    session.put(SIGNUP_KEY, 'inscription' in request.qs())
    return ally.use('google').redirect()
  }

  // Google renvoie l'utilisateur ici après son choix
  async callback(ctx: HttpContext) {
    const { ally, auth, response, session, logger } = ctx
    const currentUser = auth.user
    const isSignup = session.pull(SIGNUP_KEY, false)
    const fail = (message: string) => {
      session.flash('googleError', message)
      return response.redirect(currentUser ? '/profile' : '/login')
    }

    const google = ally.use('google')
    if (google.accessDenied()) {
      return fail('Tu as annulé la connexion avec Google')
    }
    if (google.stateMisMatch() || google.hasError()) {
      return fail('La connexion avec Google a expiré, réessaie')
    }

    let profile: GoogleProfile
    try {
      const { id, name, email, emailVerificationState } = await google.user()
      profile = { id, name, email, emailVerified: emailVerificationState === 'verified' }
    } catch (error) {
      logger.error({ err: error }, 'Échec de la connexion avec Google')
      return fail('Google ne répond pas, réessaie un peu plus tard')
    }

    const result = currentUser
      ? await linkGoogleAccount(currentUser, profile)
      : await findOrCreateGoogleUser(profile, isSignup)
    if ('error' in result) {
      return fail(result.error)
    }

    if (currentUser) {
      return response.redirect('/profile')
    }
    await logIn(ctx, result.user)
    await claimGuestLinks(session, result.user)
    return response.redirect('/home')
  }
}
