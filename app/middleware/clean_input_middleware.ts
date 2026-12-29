import { Exception } from '@adonisjs/core/exceptions'
import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

const hasNullCharacter = (value: unknown): boolean => {
  if (typeof value === 'string') {
    return value.includes('\0')
  }
  return typeof value === 'object' && value !== null && Object.values(value).some(hasNullCharacter)
}

// PostgreSQL refuse le caractère invisible « \0 » : sans ce contrôle, la page répond « 500 »
export default class CleanInputMiddleware {
  async handle({ params, request }: HttpContext, next: NextFn) {
    if (hasNullCharacter([params, request.all()])) {
      throw new Exception('Ce texte contient un caractère interdit', { status: 400 })
    }
    return next()
  }
}
