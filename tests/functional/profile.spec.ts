import { test } from '@japa/runner'
import { createUser, isolateTests } from '#tests/helpers'

test.group('Profil', (group) => {
  isolateTests(group)

  test('change son nom', async ({ client, assert }) => {
    const alice = await createUser('alice')
    const save = (fullName: string) =>
      client.put('/profile').json({ fullName }).accept('json').loginAs(alice).withCsrfToken()

    const saved = await save('  Alice Martin ')
    saved.assertStatus(200)
    await alice.refresh()
    assert.equal(alice.fullName, 'Alice Martin')
    const page = await client.get('/profile').loginAs(alice)
    page.assertTextIncludes('Alice Martin')
    page.assertTextIncludes('Membre depuis')

    for (const name of ['Al', '     ', 'a'.repeat(101)]) {
      const refused = await save(name)
      refused.assertStatus(422)
    }
    await alice.refresh()
    assert.equal(alice.fullName, 'Alice Martin')
  })
})
