import { test } from '@japa/runner'
import hash from '@adonisjs/core/services/hash'
import { DateTime } from 'luxon'
import Url from '#models/url'
import User from '#models/user'
import { recordClick } from '#services/click_stats'
import { createUser, isolateTests } from '#tests/helpers'

const API = '/api/v1/links'

test.group('API des liens', (group) => {
  isolateTests(group)

  const createKey = async (name: string) => {
    const user = await createUser(name)
    const key = await User.apiKeys.create(user, ['*'], { name: 'test' })
    return { user, key: key.value!.release() }
  }

  const createUrl = (user: User, shortUrl: string) =>
    Url.create({ shortUrl, originalUrl: 'https://example.com', userId: user.id })

  test('refuse sans clé, avec une fausse clé ou avec la session du site', async ({ client }) => {
    const alice = await createUser('alice')
    for (const request of [
      client.get(API),
      client.get(API).bearerToken('bly_faux'),
      client.get(API).loginAs(alice),
      client.post(API).json({ originalUrl: 'https://example.com' }).loginAs(alice),
    ]) {
      const response = await request
      response.assertStatus(401)
      response.assertBody({ message: "Clé d'API absente ou invalide" })
    }
  })

  test('la documentation est publique', async ({ client }) => {
    const response = await client.get('/api')
    response.assertStatus(200)
    response.assertTextIncludes('http://localhost:3333/api/v1/links')
  })

  test('une clé supprimée ne marche plus', async ({ client }) => {
    const { user, key } = await createKey('alice')
    const before = await client.get(API).bearerToken(key)
    before.assertStatus(200)
    await User.apiKeys.deleteAll(user)
    const after = await client.get(API).bearerToken(key)
    after.assertStatus(401)
  })

  test('crée, lit, modifie et supprime un lien', async ({ client, assert }) => {
    const { user, key } = await createKey('alice')
    const created = await client.post(API).bearerToken(key).json({
      originalUrl: 'https://example.com/a',
      shortCode: 'soldes',
      expiresOn: '2099-12-31',
      password: 'sesame',
    })
    created.assertStatus(201)
    const { id } = created.body().data
    created.assertBodyContains({
      data: { shortCode: 'soldes', expiresOn: '2099-12-31', isProtected: true, isExpired: false },
    })
    assert.notProperty(created.body().data, 'password')
    const url = await Url.findOrFail(id)
    assert.equal(url.userId, user.id)
    assert.isTrue(await hash.verify(url.password!, 'sesame'))

    const updated = await client
      .patch(`${API}/${id}`)
      .bearerToken(key)
      .json({ originalUrl: 'https://example.com/b', password: null })
    updated.assertStatus(200)

    const shown = await client.get(`${API}/${id}`).bearerToken(key)
    shown.assertBodyContains({
      data: {
        originalUrl: 'https://example.com/b',
        shortCode: 'soldes',
        expiresOn: '2099-12-31',
        isProtected: false,
      },
    })

    const deleted = await client.delete(`${API}/${id}`).bearerToken(key)
    deleted.assertStatus(204)
    const gone = await client.get(`${API}/${id}`).bearerToken(key)
    gone.assertStatus(404)
  })

  test('ne montre ni ne touche les liens des autres', async ({ client, assert }) => {
    const { key } = await createKey('alice')
    const bob = await createUser('bob')
    const url = await createUrl(bob, 'bob1')

    const list = await client.get(API).bearerToken(key)
    assert.lengthOf(list.body().data, 0)
    const path = `${API}/${url.id}`
    for (const request of [
      client.get(path),
      client.get(`${path}/stats`),
      client.patch(path).json({ originalUrl: 'https://example.org' }),
      client.delete(path),
    ]) {
      const response = await request.bearerToken(key)
      response.assertStatus(404)
    }
    await url.refresh()
    assert.equal(url.originalUrl, 'https://example.com')
  })

  test('explique les erreurs en JSON', async ({ client, assert }) => {
    const { user, key } = await createKey('alice')
    const url = await createUrl(user, 'pris')
    const post = (data: object) => client.post(API).bearerToken(key).json(data)

    const invalid = await post({ originalUrl: 'faux' })
    invalid.assertStatus(422)
    assert.equal(invalid.body().errors[0].field, 'originalUrl')
    assert.isString(invalid.body().message)
    const taken = await post({ originalUrl: 'https://example.com', shortCode: 'pris' })
    taken.assertStatus(409)
    const reserved = await post({ originalUrl: 'https://example.com', shortCode: 'api' })
    reserved.assertStatus(422)

    await url.merge({ blockedAt: DateTime.now() }).save()
    const blocked = await client.delete(`${API}/${url.id}`).bearerToken(key)
    blocked.assertStatus(403)

    for (const path of ['/api/v1/rien', `${API}/abc`, `${API}/99999999999999`]) {
      const missing = await client.get(path).bearerToken(key)
      missing.assertStatus(404)
      assert.isString(missing.body().message)
    }
  })

  test('liste par pages, avec une page vide à la fin', async ({ client, assert }) => {
    const { user, key } = await createKey('alice')
    for (let i = 0; i < 21; i++) {
      await createUrl(user, `lien-${i}`)
    }
    const page = async (query: string) => {
      const response = await client.get(`${API}?${query}`).bearerToken(key)
      return response.body()
    }

    const first = await page('page=1')
    assert.lengthOf(first.data, 20)
    const second = await page('page=2')
    assert.lengthOf(second.data, 1)
    assert.deepEqual(second.meta, { page: 2, lastPage: 2, total: 21, perPage: 20 })
    const third = await page('page=3')
    assert.lengthOf(third.data, 0)
    const search = await page('q=lien-20')
    assert.lengthOf(search.data, 1)
  })

  test('donne les statistiques d’un lien', async ({ client, assert }) => {
    const { user, key } = await createKey('alice')
    const url = await createUrl(user, 'stats')
    await recordClick(url.id)
    await recordClick(url.id, { source: 'qr' })
    const response = await client.get(`${API}/${url.id}/stats`).bearerToken(key)
    response.assertBodyContains({ data: { total: 2, scans: 1, last30Days: 2 } })
    assert.lengthOf(response.body().data.days, 30)
  })

  test('limite à 60 requêtes par minute et par utilisateur', async ({ client, assert }) => {
    const { key } = await createKey('alice')
    const get = (token: string) => client.get(API).bearerToken(token)
    for (let i = 0; i < 60; i++) {
      await get(key)
    }
    const refused = await get(key)
    refused.assertStatus(429)
    assert.exists(refused.header('retry-after'))
    const bob = await createKey('bob')
    const other = await get(bob.key)
    other.assertStatus(200)
  })
})
