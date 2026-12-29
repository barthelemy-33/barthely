import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import User from '#models/user'
import { createUser, isolateTests } from '#tests/helpers'

test.group('Clés d’API', (group) => {
  isolateTests(group)

  test('montre la clé une seule fois et garde seulement son hash', async ({ client, assert }) => {
    const alice = await createUser('alice')
    const response = await client
      .post('/api-keys')
      .json({ name: 'Mon app' })
      .loginAs(alice)
      .withCsrfToken()
    response.assertStatus(201)
    const { key } = response.body()
    assert.match(key, /^bly_/)

    const row = await db.from('api_keys').firstOrFail()
    assert.notInclude(key, row.hash)
    const page = await client.get('/profile').loginAs(alice)
    page.assertTextIncludes('Mon app')
    assert.notInclude(page.text(), key)
  })

  test('limite à 5 clés et refuse un nom vide', async ({ client }) => {
    const alice = await createUser('alice')
    const create = (name: string) =>
      client.post('/api-keys').json({ name }).accept('json').loginAs(alice).withCsrfToken()

    const empty = await create('')
    empty.assertStatus(422)
    for (let i = 0; i < 5; i++) {
      await User.apiKeys.create(alice, ['*'], { name: `clé ${i}` })
    }
    const refused = await create('de trop')
    refused.assertStatus(422)
  })

  test('on ne supprime que ses propres clés', async ({ client, assert }) => {
    const [alice, bob] = [await createUser('alice'), await createUser('bob')]
    const key = await User.apiKeys.create(alice, ['*'], { name: 'Mon app' })
    const remove = (user: User) =>
      client.delete(`/api-keys/${key.identifier}`).loginAs(user).withCsrfToken()

    const refused = await remove(bob)
    refused.assertStatus(404)
    const accepted = await remove(alice)
    accepted.assertStatus(200)
    assert.lengthOf(await User.apiKeys.all(alice), 0)
  })
})
