import type { HttpContext } from '@adonisjs/core/http'
import User from '#models/user'
import { apiKeyValidator } from '#validators/api_key'

const MAX_KEYS = 5

export default class ApiKeysController {
  // La clé n'est montrée qu'ici : la base ne garde que son hash
  async store({ request, response, auth }: HttpContext) {
    const { name } = await request.validateUsing(apiKeyValidator)
    const user = auth.user!

    // Comptées après la création : des demandes envoyées en même temps ne passent pas la limite
    const key = await User.apiKeys.create(user, ['*'], { name })
    const keys = await User.apiKeys.all(user)
    if (keys.length > MAX_KEYS) {
      await User.apiKeys.delete(user, key.identifier)
      return response.unprocessableEntity({
        message: `Tu as déjà ${MAX_KEYS} clés : supprimes-en une d'abord`,
      })
    }
    return response.created({ key: key.value!.release() })
  }

  async destroy({ params, response, auth }: HttpContext) {
    const deleted = await User.apiKeys.delete(auth.user!, params.id)
    if (!deleted) {
      return response.notFound({ message: "Cette clé n'existe pas" })
    }
    return response.json({ message: 'Clé supprimée' })
  }
}
