import vine from '@vinejs/vine'
import { publicOnly } from '#services/webhooks'

export const webhookValidator = vine.compile(
  vine.object({
    url: vine
      .string()
      .trim()
      .url({
        protocols: publicOnly ? ['https'] : ['http', 'https'],
        require_protocol: true,
        require_tld: publicOnly,
        disallow_auth: true,
      })
      .maxLength(500),
  })
)
