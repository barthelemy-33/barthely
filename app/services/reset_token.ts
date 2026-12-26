import { createHash } from 'node:crypto'
import string from '@adonisjs/core/helpers/string'

// Seul le hash est gardé en base : une fuite ne donne pas de jeton utilisable
export const hashResetToken = (token: string): string => {
  return createHash('sha256').update(token).digest('hex')
}

export const createResetToken = (): { token: string; hash: string } => {
  const token = string.generateRandom(32)
  return { token, hash: hashResetToken(token) }
}
