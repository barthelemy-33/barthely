import type { HttpRequest } from '@adonisjs/core/http'

// Robots et aperçus de liens (WhatsApp, Facebook…). « Cubot » est une marque de téléphone.
const ROBOTS = /(?<!cu)bot|crawl|spider|slurp|preview|facebookexternalhit|^whatsapp/i

// Une visite compte si une personne ouvre vraiment le lien
export const isHumanVisit = (request: HttpRequest): boolean => {
  const purpose = request.header('sec-purpose') ?? request.header('purpose') ?? ''
  return (
    request.method() !== 'HEAD' &&
    !purpose.includes('prefetch') &&
    !ROBOTS.test(request.header('user-agent') ?? '')
  )
}
