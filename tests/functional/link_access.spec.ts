import type { ApiClient } from '@japa/api-client'
import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import Url from '#models/url'
import { getClickStats } from '#services/click_stats'
import { createUser, isolateTests } from '#tests/helpers'

const day = (days: number) => DateTime.now().setZone('Africa/Kinshasa').plus({ days }).toISODate()!

const totalOf = async (url: Url) => {
  const stats = await getClickStats([url.id])
  return stats.get(url.id)!.total
}

test.group('Date de fin', (group) => {
  isolateTests(group)

  test('{name}')
    .with([
      { name: 'marche avant la date', expiresOn: day(1), status: 302 },
      { name: 'marche encore le dernier jour', expiresOn: day(0), status: 302 },
      { name: 'expire le lendemain', expiresOn: day(-1), status: 410 },
      { name: 'n’expire jamais sans date', expiresOn: null, status: 302 },
    ])
    .run(async ({ client, assert }, { expiresOn, status }) => {
      const alice = await createUser('alice')
      const url = await Url.create({
        shortUrl: 'promo',
        originalUrl: 'https://example.com/secret',
        userId: alice.id,
      })
      const update = await client
        .put(`/urls/${url.id}`)
        .json({ expiresOn })
        .loginAs(alice)
        .withCsrfToken()
      update.assertStatus(200)

      const visit = await client.get('/promo').redirects(0)
      visit.assertStatus(status)
      assert.equal(await totalOf(url), status === 302 ? 1 : 0)
      if (status === 410) {
        visit.assertTextIncludes('Ce lien a expiré')
        assert.notInclude(visit.text(), 'example.com/secret')
      }
    })

  test('repousser ou retirer la date réactive le lien', async ({ client, assert }) => {
    const alice = await createUser('alice')
    const url = await Url.create({
      shortUrl: 'promo',
      originalUrl: 'https://example.com',
      userId: alice.id,
      expiresOn: DateTime.fromISO(day(-3)),
    })
    const save = (data: object) =>
      client.put(`/urls/${url.id}`).json(data).accept('json').loginAs(alice).withCsrfToken()

    // Changer autre chose garde la date
    await save({ originalUrl: 'https://example.org' })
    await url.refresh()
    assert.equal(url.expiresOn?.toISODate(), day(-3))

    const invalid = await save({ expiresOn: '2026-02-31x' })
    invalid.assertStatus(422)

    // Un champ vidé dans le formulaire
    await save({ expiresOn: '' })
    await url.refresh()
    assert.isNull(url.expiresOn)
    const visit = await client.get('/promo').redirects(0)
    visit.assertStatus(302)
  })
})

test.group('Mémoire du navigateur', (group) => {
  isolateTests(group)

  test('un lien n’est jamais gardé en mémoire, sinon il resterait « expiré »', async ({
    client,
  }) => {
    const url = await Url.create({
      shortUrl: 'promo',
      originalUrl: 'https://example.com',
      expiresOn: DateTime.fromISO(day(-1)),
    })
    const expired = await client.get('/promo').redirects(0)
    expired.assertStatus(410)
    expired.assertHeader('cache-control', 'no-store')

    await url.merge({ expiresOn: DateTime.fromISO(day(1)) }).save()
    const open = await client.get('/promo').redirects(0)
    open.assertStatus(302)
    open.assertHeader('cache-control', 'no-store')
  })
})

test.group('Mot de passe d’un lien', (group) => {
  isolateTests(group)

  const createProtected = async (client: ApiClient) => {
    const alice = await createUser('alice')
    const url = await Url.create({
      shortUrl: 'prive',
      originalUrl: 'https://example.com/secret',
      userId: alice.id,
    })
    const response = await client
      .put(`/urls/${url.id}`)
      .json({ password: 'sesame' })
      .loginAs(alice)
      .withCsrfToken()
    response.assertStatus(200)
    await url.refresh()
    return { alice, url, response }
  }

  const unlock = (client: ApiClient, password: string, path = '/prive') =>
    client.post(path).form({ password }).withCsrfToken().redirects(0)

  test('hache le mot de passe et ne le renvoie jamais', async ({ client, assert }) => {
    const { alice, url, response } = await createProtected(client)
    assert.notInclude(url.password!, 'sesame')
    assert.notProperty(response.body(), 'password')
    const list = await client.get('/urls').loginAs(alice)
    assert.notProperty(list.body().allLink[0], 'password')
  })

  test('demande le mot de passe, puis redirige et compte la visite', async ({ client, assert }) => {
    const { url } = await createProtected(client)

    const page = await client.get('/prive').redirects(0)
    page.assertStatus(200)
    page.assertTextIncludes('Ce lien est protégé')
    assert.notInclude(page.text(), 'example.com/secret')

    const wrong = await unlock(client, 'faux')
    wrong.assertStatus(422)
    wrong.assertTextIncludes('Mot de passe incorrect')
    assert.notInclude(wrong.text(), 'example.com/secret')
    assert.equal(await totalOf(url), 0)

    const right = await unlock(client, 'sesame', '/prive?qr')
    right.assertStatus(302)
    right.assertHeader('location', 'https://example.com/secret')
    const stats = await getClickStats([url.id])
    assert.deepInclude(stats.get(url.id)!, { total: 1, scans: 1 })
  })

  test('bloque après 10 erreurs, même avec le bon mot de passe', async ({ client }) => {
    await createProtected(client)
    for (let i = 0; i < 10; i++) {
      const wrong = await unlock(client, 'faux')
      wrong.assertStatus(422)
    }
    const blocked = await unlock(client, 'sesame')
    blocked.assertStatus(429)
  })

  test('le mot de passe n’ouvre pas un lien expiré ou bloqué', async ({ client }) => {
    const { url } = await createProtected(client)
    await url.merge({ expiresOn: DateTime.fromISO(day(-1)) }).save()
    const expired = await unlock(client, 'sesame')
    expired.assertStatus(410)
    await url.merge({ expiresOn: null, blockedAt: DateTime.now() }).save()
    const blocked = await unlock(client, 'sesame')
    blocked.assertStatus(410)
  })

  test('garde le mot de passe s’il est absent, le retire s’il est vide', async ({
    client,
    assert,
  }) => {
    const { alice, url } = await createProtected(client)
    const save = (data: object) =>
      client.put(`/urls/${url.id}`).json(data).accept('json').loginAs(alice).withCsrfToken()

    await save({ originalUrl: 'https://example.org' })
    await url.refresh()
    assert.isNotNull(url.password)
    const short = await save({ password: 'abc' })
    short.assertStatus(422)

    await save({ password: '' })
    await url.refresh()
    assert.isNull(url.password)
    const visit = await client.get('/prive').redirects(0)
    visit.assertStatus(302)
  })
})
