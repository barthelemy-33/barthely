import { createHmac, randomUUID } from 'node:crypto'
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { isIP } from 'node:net'
import { setTimeout as wait } from 'node:timers/promises'
import app from '@adonisjs/core/services/app'
import logger from '@adonisjs/core/services/logger'
import { DateTime } from 'luxon'
import Webhook from '#models/webhook'
import { isPublicAddress, publicLookup } from '../utils/public_address.js'

export type WebhookEvent = 'link.created' | 'link.updated' | 'link.deleted' | 'ping'

const TIMEOUT = 5000
const RETRY_DELAYS = [10_000, 60_000]

// En local, on peut tester avec un programme sur sa propre machine
export const publicOnly = app.inProduction

type Delivery = { ok: boolean; result: string }

export const signWebhook = (secret: string, timestamp: string, body: string): string =>
  createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')

// Envoie une requête et ne lit que le code de la réponse. Les redirections ne sont pas suivies.
export const postJson = (
  address: string,
  body: string,
  headers: Record<string, string>,
  onlyPublic = publicOnly
): Promise<Delivery> => {
  return new Promise((resolve) => {
    const fail = (result: string) => resolve({ ok: false, result })
    const url = new URL(address)
    const host = url.hostname.replace(/^\[|\]$/g, '')
    // Une adresse IP écrite telle quelle ne passe pas par « lookup »
    if (onlyPublic && isIP(host) && !isPublicAddress(host)) {
      return fail('Adresse interne refusée')
    }

    const send = url.protocol === 'https:' ? httpsRequest : httpRequest
    const signal = AbortSignal.timeout(TIMEOUT)
    const request = send(
      url,
      {
        method: 'POST',
        agent: false,
        signal,
        lookup: onlyPublic ? publicLookup : undefined,
        headers: {
          ...headers,
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          'User-Agent': 'Barthely-Webhook',
        },
      },
      (response) => {
        const status = response.statusCode ?? 0
        response.destroy()
        resolve({ ok: status >= 200 && status < 300, result: `Réponse ${status}` })
      }
    )
    request.on('error', () => fail(signal.aborted ? 'Pas de réponse' : 'Connexion impossible'))
    request.end(body)
  })
}

// Envoie un message signé, puis réessaie si l'autre programme ne répond pas bien
export const deliver = async (
  webhook: Webhook,
  event: WebhookEvent,
  data: object,
  delays = RETRY_DELAYS
): Promise<Delivery> => {
  const id = randomUUID() // le même à chaque essai, pour repérer un doublon
  const body = JSON.stringify({ id, event, sentAt: new Date().toISOString(), data })

  const attempt = () => {
    const timestamp = String(Math.floor(Date.now() / 1000))
    return postJson(webhook.url, body, {
      'X-Barthely-Event': event,
      'X-Barthely-Timestamp': timestamp,
      'X-Barthely-Signature': signWebhook(webhook.secret, timestamp, body),
    })
  }

  let delivery = await attempt()
  for (const delay of delays) {
    if (delivery.ok) {
      break
    }
    await wait(delay, undefined, { ref: false })
    delivery = await attempt()
  }

  await Webhook.query()
    .where('id', webhook.id)
    .update({ lastResult: delivery.result, lastSentAt: DateTime.now().toSQL() })
  return delivery
}

// Envois en cours, pour que les tests puissent les attendre
export const pendingDeliveries = new Set<Promise<unknown>>()

// Prévient les programmes de l'utilisateur, sans faire attendre la page.
// Un problème de webhook ne doit jamais empêcher de gérer un lien.
export const notifyWebhooks = async (
  userId: number | null,
  event: WebhookEvent,
  data: object
): Promise<void> => {
  if (!userId) {
    return
  }
  try {
    for (const webhook of await Webhook.query().where('userId', userId)) {
      const delivery = deliver(webhook, event, data)
        .catch((err) => logger.error({ err }, 'Webhook non envoyé'))
        .finally(() => pendingDeliveries.delete(delivery))
      pendingDeliveries.add(delivery)
    }
  } catch (err) {
    logger.error({ err }, 'Webhooks non envoyés')
  }
}
