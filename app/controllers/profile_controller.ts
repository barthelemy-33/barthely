import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import User from '#models/user'
import Webhook from '#models/webhook'
import { getUserSummary } from '#services/user_summary'
import { updateProfileValidator } from '#validators/user'

const formatDate = (date: Date): string =>
  DateTime.fromJSDate(date).setLocale('fr').toFormat('d LLL yyyy')

export default class ProfileController {
  async show({ view, auth }: HttpContext) {
    const user = auth.user!
    const keys = await User.apiKeys.all(user)
    const webhooks = await Webhook.query().where('userId', user.id).orderBy('id')
    return view.render('pages/profile', {
      user,
      memberSince: formatDate(user.createdAt.toJSDate()),
      summary: await getUserSummary(user.id),
      apiKeys: keys.map((key) => ({
        id: key.identifier,
        name: key.name,
        createdAt: formatDate(key.createdAt),
        lastUsedAt: key.lastUsedAt && formatDate(key.lastUsedAt),
      })),
      webhooks: webhooks.map(({ id, url, lastResult, lastSentAt }) => ({
        id,
        url,
        lastResult,
        lastSentAt: lastSentAt && formatDate(lastSentAt.toJSDate()),
      })),
    })
  }

  // Seul le nom se change ici : l'email sert à se connecter
  async update({ request, response, auth }: HttpContext) {
    const { fullName } = await request.validateUsing(updateProfileValidator)
    await auth.user!.merge({ fullName }).save()
    return response.json({ fullName })
  }
}
