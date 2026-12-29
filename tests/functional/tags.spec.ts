import { test } from '@japa/runner'
import Url from '#models/url'
import User from '#models/user'
import { getUserTags } from '#services/tags'
import { createUser, isolateTests } from '#tests/helpers'

test.group('Étiquettes', (group) => {
  isolateTests(group)

  const createUrl = (shortUrl: string, userId: number, tags: string[] = [], isQr = false) =>
    Url.create({ shortUrl, originalUrl: 'https://exemple.com', userId, tags, isQr })

  test('se rangent sans doublon et filtrent la liste', async ({ client, assert }) => {
    const [alice, bob] = [await createUser('alice'), await createUser('bob')]
    const url = await createUrl('cours', alice.id)
    await createUrl('autre-lien', alice.id, ['École'])
    await createUrl('sans-rien', alice.id)
    await createUrl('mon-qr', alice.id, ['Fête'], true)
    await createUrl('chez-bob', bob.id, ['École', 'Secret'])

    const edit = (data: object) =>
      client.put(`/urls/${url.id}`).json(data).accept('json').loginAs(alice).withCsrfToken()
    const saved = await edit({ tags: [' école ', 'ÉCOLE', 'Mes  <b>notes</b>'] })
    saved.assertStatus(200)
    await url.refresh()
    // « école » reprend l'écriture déjà utilisée
    assert.deepEqual(url.tags, ['École', 'Mes <b>notes</b>'])
    // Absentes : les étiquettes restent
    await edit({ title: 'Cours' })
    await url.refresh()
    assert.lengthOf(url.tags, 2)

    const list = await client.get('/links').qs({ etiquette: 'École' }).loginAs(alice)
    assert.deepEqual(
      Array.from(list.text().matchAll(/data-code="([^"]+)"/g), ([, code]) => code),
      ['autre-lien', 'cours']
    )
    assert.notInclude(list.text(), 'Secret')
    assert.notInclude(list.text(), '<b>notes')
    const found = await client.get('/links').qs({ q: 'notes' }).loginAs(alice)
    found.assertTextIncludes('data-code="cours"')
    assert.deepEqual(await getUserTags(alice.id, true), [{ name: 'Fête', count: 1 }])

    const empty = await client.get('/links').qs({ etiquette: 'Inconnue' }).loginAs(alice)
    empty.assertTextIncludes('Aucun lien trouvé')
    const wrong = await client.get('/links?etiquette[]=x').loginAs(alice)
    wrong.assertStatus(200)
  })

  test('refuse {name}')
    .with([
      { name: 'plus de 5 étiquettes', tags: ['a', 'b', 'c', 'd', 'e', 'f'] },
      { name: 'une étiquette trop longue', tags: ['a'.repeat(31)] },
      { name: 'une étiquette vide', tags: ['  '] },
    ])
    .run(async ({ client, assert }, { tags }) => {
      const alice = await createUser('alice')
      const url = await createUrl('lien', alice.id, ['Avant'])
      const response = await client
        .put(`/urls/${url.id}`)
        .json({ tags })
        .accept('json')
        .loginAs(alice)
        .withCsrfToken()
      response.assertStatus(422)
      assert.match(response.body().errors[0].message, /étiquette/)
      await url.refresh()
      assert.deepEqual(url.tags, ['Avant'])
    })

  test('se lisent, se modifient et filtrent avec l’API', async ({ client, assert }) => {
    const alice = await createUser('alice')
    const token = await User.apiKeys.create(alice, ['*'], { name: 'test' })
    const key = token.value!.release()
    const create = (data: object) =>
      client
        .post('/api/v1/links')
        .bearerToken(key)
        .json({ originalUrl: 'https://exemple.com', ...data })

    const plain = await create({})
    assert.deepEqual(plain.body().data.tags, [])
    const tagged = await create({ tags: ['École'] })
    const { id, tags } = tagged.body().data
    assert.deepEqual(tags, ['École'])

    const list = await client.get('/api/v1/links').qs({ tag: 'École' }).bearerToken(key)
    assert.deepEqual(
      list.body().data.map((link: { id: number }) => link.id),
      [id]
    )
    const cleared = await client.patch(`/api/v1/links/${id}`).bearerToken(key).json({ tags: [] })
    assert.deepEqual(cleared.body().data.tags, [])
  })
})
