import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import Url from '#models/url'
import User from '#models/user'
import { getAdminStats } from '#services/admin_stats'
import { getClickStats, recordClick } from '#services/click_stats'
import { createLogin } from '#services/logins'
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
    reuse.assertStatus(409)

    await url.refresh()
    assert.equal(url.originalUrl, 'https://example.com')
  })

  test('le propriétaire voit que son lien est bloqué', async ({ client }) => {
    const alice = await createUser('alice')
    await Url.create({
      shortUrl: 'piege',
      originalUrl: 'https://example.com',
      userId: alice.id,
      blockedAt: DateTime.now(),
    })
    const page = await client.get('/links').loginAs(alice)
    page.assertTextIncludes('Un administrateur a désactivé ce lien')
  })
})

test.group('Page d’administration', (group) => {
  isolateTests(group)

  test('refuse les visiteurs et les simples utilisateurs', async ({ client }) => {
    const alice = await createUser('alice')
    const refused = await client.get('/admin').loginAs(alice)
    refused.assertStatus(403)
    const visitor = await client.get('/admin').redirects(0)
    visitor.assertStatus(302)
  })

  test('compte les clients, liens, QR codes, clics et scans avec leur date', async ({ assert }) => {
    const alice = await createUser('alice')
    const old = await createUser('ancien')
    await old.merge({ googleId: 'g1' }).save()
    await User.query()
      .where('id', old.id)
      .update({ createdAt: DateTime.utc().minus({ days: 40 }).toSQL() })
    const link = await Url.create({ shortUrl: 'a', originalUrl: 'https://a.fr', userId: alice.id })
    await Url.create({ shortUrl: 'b', originalUrl: 'https://b.fr', isQr: true })
    await recordClick(link.id)
    await recordClick(link.id, { source: 'qr' })
    await recordClick(link.id, { source: 'qr' })

    const stats = await getAdminStats()
    assert.deepEqual(stats.users, { total: 2, recent: 1 })
    assert.equal(stats.googleUsers, 1)
    assert.deepEqual(stats.links, { total: 1, recent: 1 })
    assert.deepEqual(stats.qrCodes, { total: 1, recent: 1 })
    assert.deepEqual(stats.clicks, { total: 1, recent: 1 })
    assert.deepEqual(stats.scans, { total: 2, recent: 2 })
    assert.equal(stats.visits.recent, 3)
    assert.lengthOf(stats.activity, 1)
    assert.deepInclude(stats.activity[0], { users: 1, links: 1, qrCodes: 1, clicks: 1, scans: 2 })
  })

  test('mesure les inscrits revenus la semaine suivante', async ({ client, assert }) => {
    const age = async (user: User, days: number) => {
      const createdAt = DateTime.utc().minus({ days }).toSQL()
      await User.query().where('id', user.id).update({ createdAt })
    }
    const empty = await getAdminStats()
    assert.deepEqual(empty.returns, { returned: 0, total: 0, percent: null })

    // Chaque personne revient une fois, tant de jours après son inscription
    for (const days of [3, 7.1, 13.9, 14.1]) {
      const user = await createUser(`jour${days}`)
      await age(user, days)
      await createLogin(user.id)
      await age(user, 20)
    }
    // Revient trop tôt pour être jugée, et compte plus ancien que la mesure
    await age(await createUser('recente'), 10)
    const before = await createUser('avant')
    await age(before, 90)
    await db.from('users').where('id', before.id).update({ returned_next_week: null })

    const stats = await getAdminStats()
    assert.deepEqual(stats.returns, { returned: 2, total: 4, percent: 50 })
    const page = await client.get('/admin').loginAs(await createAdmin())
    page.assertTextIncludes('Inscrits de retour')
    page.assertTextIncludes('50 %')
  })

  test('cherche par {name}')
    .with([
      { name: 'code', q: 'MENU', found: true },
      { name: 'adresse', q: 'exemple.com/carte', found: true },
      { name: 'email', q: 'alice@', found: true },
      { name: 'texte absent', q: 'zzz', found: false },
      { name: 'joker SQL', q: '%', found: false },
    ])
    .run(async ({ client, assert }, { q, found }) => {
      const alice = await createUser('alice')
      await Url.create({
        shortUrl: 'menu',
        originalUrl: 'https://exemple.com/carte',
        userId: alice.id,
      })
      const page = await client
        .get('/admin')
        .qs({ q })
        .loginAs(await createAdmin())
      page.assertStatus(200)
      assert.equal(page.text().includes('Aucun lien trouvé'), !found)
    })

  test('affiche 20 liens par page', async ({ client, assert }) => {
    const admin = await createAdmin()
    await Url.createMany(
      Array.from({ length: 21 }, (_, index) => ({
        shortUrl: `lien-${index}`,
        originalUrl: 'https://example.com',
      }))
    )
    const first = await client.get('/admin').loginAs(admin)
    assert.include(first.text(), 'Page 1 sur 2')
    assert.notInclude(first.text(), 'lien-0<')
    const second = await client.get('/admin?page=2').loginAs(admin)
    assert.include(second.text(), 'lien-0<')
    const invalid = await client.get('/admin?page=abc').loginAs(admin)
    invalid.assertStatus(200)
  })
})
