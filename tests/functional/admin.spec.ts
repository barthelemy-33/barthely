import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import Url from '#models/url'
import { getClickStats } from '#services/click_stats'
import { createAdmin, createUser, isolateTests } from '#tests/helpers'

test.group('Blocage des liens', (group) => {
  isolateTests(group)

  test('un administrateur bloque puis débloque un lien', async ({ client, assert }) => {
    const admin = await createAdmin()
    const url = await Url.create({ shortUrl: 'piege', originalUrl: 'https://example.com' })

    const block = await client.post(`/admin/urls/${url.id}/block`).loginAs(admin).withCsrfToken()
    block.assertStatus(200)
    const blocked = await client.get('/piege').redirects(0)
    blocked.assertStatus(410)
    blocked.assertTextIncludes('Ce lien a été désactivé')
    assert.notInclude(blocked.text(), 'https://example.com')
    const stats = await getClickStats([url.id])
    assert.equal(stats.get(url.id)!.total, 0)

    await client.delete(`/admin/urls/${url.id}/block`).loginAs(admin).withCsrfToken()
    const unblocked = await client.get('/piege').redirects(0)
    unblocked.assertStatus(302)
  })

  test('un utilisateur ne bloque et ne débloque rien', async ({ client, assert }) => {
    const alice = await createUser('alice')
    const url = await Url.create({
      shortUrl: 'piege',
      originalUrl: 'https://example.com',
      userId: alice.id,
      blockedAt: DateTime.now(),
    })

    const unblock = await client
      .delete(`/admin/urls/${url.id}/block`)
      .loginAs(alice)
      .withCsrfToken()
    unblock.assertStatus(403)
    const visitor = await client.post(`/admin/urls/${url.id}/block`).accept('json').withCsrfToken()
    visitor.assertStatus(401)
    await url.refresh()
    assert.isNotNull(url.blockedAt)
  })

  test('le propriétaire ne contourne pas le blocage', async ({ client, assert }) => {
    const alice = await createUser('alice')
    const url = await Url.create({
      shortUrl: 'piege',
      originalUrl: 'https://example.com',
      userId: alice.id,
      blockedAt: DateTime.now(),
    })

    const update = await client
      .put(`/urls/${url.id}`)
      .json({ originalUrl: 'https://example.org', shortUrl: 'autre' })
      .loginAs(alice)
      .withCsrfToken()
    update.assertStatus(403)
    const destroy = await client.delete(`/urls/${url.id}`).loginAs(alice).withCsrfToken()
    destroy.assertStatus(403)
    const reuse = await client
      .post('/urls')
      .json({ originalUrl: 'https://example.org', shortUrl: 'piege' })
      .loginAs(alice)
      .withCsrfToken()
    reuse.assertStatus(400)

    await url.refresh()
    assert.equal(url.originalUrl, 'https://example.com')
  })
})
