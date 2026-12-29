import type { Group } from '@japa/runner/core'
import testUtils from '@adonisjs/core/services/test_utils'
import limiter from '@adonisjs/limiter/services/main'
import { DateTime } from 'luxon'
import User from '#models/user'

// Chaque test part d'une base vide et de compteurs à zéro
export const isolateTests = (group: Group) => {
  group.each.setup(() => testUtils.db().withGlobalTransaction())
  group.each.setup(() => limiter.clear())
}

export const createUser = (name: string) => {
  return User.create({
    fullName: `Test ${name}`,
    username: name,
    email: `${name}@example.com`,
    password: 'secret1',
    emailVerifiedAt: DateTime.now(),
  })
}

export const createAdmin = async () => {
  const admin = await createUser('admin')
  return admin.merge({ role: 'administrateur' }).save()
}
