import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import User from '#models/user'

const formatDate = (date: Date): string =>
  DateTime.fromJSDate(date).setLocale('fr').toFormat('d LLL yyyy')

export default class ProfileController {
  async show({ view, auth }: HttpContext) {
    const user = auth.user!
    const keys = await User.apiKeys.all(user)
    return view.render('pages/profile', {
      user,
      apiKeys: keys.map((key) => ({
        id: key.identifier,
        name: key.name,
        createdAt: formatDate(key.createdAt),
        lastUsedAt: key.lastUsedAt && formatDate(key.lastUsedAt),
      })),
    })
  }
}
