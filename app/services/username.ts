import string from '@adonisjs/core/helpers/string'
import User from '#models/user'

// Propose un nom d'utilisateur libre à partir de l'email
export const availableUsername = async (email: string): Promise<string> => {
  const base =
    email
      .split('@')[0]
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '')
      .slice(0, 30)
      .padEnd(3, '0') || 'utilisateur'

  let username = base
  while (await User.findBy('username', username)) {
    username = `${base}${string.generateRandom(4).toLowerCase()}`
  }
  return username
}
