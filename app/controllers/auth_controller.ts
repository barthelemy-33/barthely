import User from '#models/user'
import { createUserValidator } from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'

export default class AuthController {
  // controlleur pour l'inscription
  async register({ request, response, auth }: HttpContext) {
    const data = await request.validateUsing(createUserValidator)
    const user = await User.create(data)
    await auth.use('web').login(user)
    return response.json({ user })
  }
  // Controlleur pour la connexion
  async login({ request, response, auth }: HttpContext) {
    const { email, password } = request.only(['email', 'password'])

    try {
      const user = await User.verifyCredentials(email, password)
      await auth.use('web').login(user)
      return response.json({ user })
    } catch {
      return response.unauthorized({ message: 'Identifiants invalides' })
    }
  }

  // Controlleur pour la deconnexion
  async logout({ response, auth }: HttpContext) {
    await auth.use('web').logout()
    return response.json({ message: 'Déconnecté avec succès' })
  }
}
