import { test } from '@japa/runner'
import Url from '#models/url'
import User from '#models/user'
import { createUser, isolateTests } from '#tests/helpers'

const TITLE = 'Menu <b>du</b> restaurant'

test.group('Titres', (group) => {
  isolateTests(group)

  test('se donne à la création, se cherche, puis se retire', async ({ client, assert }) => {
    const alice = await createUser('alice')
    const created = await client
      .post('/urls')
      .json({ originalUrl: 'https://exemple.com/carte', title: `  ${TITLE} ` })
      .loginAs(alice)
      .withCsrfToken()
    created.assertStatus(200)
    const url = await Url.firstOrFail()
    assert.equal(url.title, TITLE)

    for (const path of ['/home', '/links', '/links?q=RESTAURANT', `/links/${url.id}`]) {
      const page = await client.get(path).loginAs(alice)
      page.assertTextIncludes('Menu &lt;b&gt;du&lt;/b&gt; restaurant')
      assert.notInclude(page.text(), TITLE)
    }

    const edit = (data: object) =>
      client.put(`/urls/${url.id}`).json(data).accept('json').loginAs(alice).withCsrfToken()
    // Absent : le titre reste
    await edit({ originalUrl: 'https://exemple.com/autre' })
    await url.refresh()
    assert.equal(url.title, TITLE)

    const tooLong = await edit({ title: 'a'.repeat(101) })
    tooLong.assertStatus(422)

    // Vide : on affiche de nouveau le nom du site
    await edit({ title: '   ' })
    await url.refresh()
    assert.isNull(url.title)
    const page = await client.get(`/links/${url.id}`).loginAs(alice)
    page.assertTextIncludes('exemple.com</h1>')
  })

  test('se lit et se modifie avec l’API', async ({ client, assert }) => {
    const alice = await createUser('alice')
    const token = await User.apiKeys.create(alice, ['*'], { name: 'test' })
    const key = token.value!.release()

    const created = await client
      .post('/api/v1/links')
      .bearerToken(key)
      .json({ originalUrl: 'https://exemple.com', title: 'Boutique' })
    created.assertStatus(201)
    const { id, title } = created.body().data
    assert.equal(title, 'Boutique')

    const found = await client.get('/api/v1/links?q=boutique').bearerToken(key)
    assert.lengthOf(found.body().data, 1)
    const changed = await client.patch(`/api/v1/links/${id}`).bearerToken(key).json({ title: null })
    assert.isNull(changed.body().data.title)
  })
})
