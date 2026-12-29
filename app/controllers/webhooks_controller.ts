import type { HttpContext } from '@adonisjs/core/http'
import string from '@adonisjs/core/helpers/string'
import Webhook from '#models/webhook'
import { deliver } from '#services/webhooks'
import { webhookValidator } from '#validators/webhook'

const MAX_WEBHOOKS = 3
const NOT_FOUND = { message: "Ce webhook n'existe pas" }

export default class WebhooksController {
  // Le secret n'est montré qu'ici
  async store({ request, response, auth }: HttpContext) {
    const { url } = await request.validateUsing(webhookValidator)
    const userId = auth.user!.id

    // Comptés après la création : des demandes envoyées en même temps ne passent pas la limite
    const secret = `whsec_${string.generateRandom(32)}`
    const webhook = await Webhook.create({ userId, url, secret })
    const webhooks = await Webhook.query().where('userId', userId)
    if (webhooks.length > MAX_WEBHOOKS) {
      await webhook.delete()
      return response.unprocessableEntity({
        message: `Tu as déjà ${MAX_WEBHOOKS} webhooks : supprimes-en un d'abord`,
      })
    }
    return response.created({ secret })
  }

  // Envoie un message d'essai et montre la réponse tout de suite
  async test(ctx: HttpContext) {
    const webhook = await this.findOwn(ctx)
    if (!webhook) {
      return ctx.response.notFound(NOT_FOUND)
    }
    const { ok, result } = await deliver(webhook, 'ping', { message: 'Bonjour !' }, [])
    return ctx.response.json({ ok, message: result })
  }

  async destroy(ctx: HttpContext) {
    const webhook = await this.findOwn(ctx)
    if (!webhook) {
      return ctx.response.notFound(NOT_FOUND)
    }
    await webhook.delete()
    return ctx.response.json({ message: 'Webhook supprimé' })
  }

  private findOwn({ params, auth }: HttpContext): Promise<Webhook | null> {
    return Webhook.query().where('id', params.id).where('userId', auth.user!.id).first()
  }
}
