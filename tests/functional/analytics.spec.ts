import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import Url from '#models/url'
import { getAnalytics } from '#services/analytics'
import { createUser, isolateTests } from '#tests/helpers'

test.group('Analyses', (group) => {
  isolateTests(group)

  const createUrl = (shortUrl: string, userId: number, isQr = false) =>
    Url.create({ shortUrl, originalUrl: 'https://example.com', userId, isQr })

  const visit = (url: Url, daysAgo: number, clicks: number, scans = 0) =>
    db.table('url_clicks').insert({
      url_id: url.id,
      day: DateTime.utc().minus({ days: daysAgo }).toISODate(),
      clicks,
      scans,
    })

  test('sépare clics et scans, et compare à la période d’avant', async ({ assert }) => {
    const [alice, bob] = [await createUser('alice'), await createUser('bob')]
    const link = await createUrl('lien', alice.id)
    const code = await createUrl('code', alice.id, true)
    await visit(link, 0, 3)
    await visit(link, 6, 1)
    await visit(link, 7, 2) // période d'avant
    await visit(link, 14, 50) // trop ancien
    await visit(code, 1, 5, 4)
    await visit(await createUrl('bob1', bob.id), 0, 99)

    const all = await getAnalytics({ userId: alice.id, days: 7 })
    assert.deepEqual(all.total, { value: 9, change: 350 })
    assert.deepEqual(all.clicks, { value: 5, change: 150 })
    assert.deepEqual(all.scans, { value: 4, change: null })
    assert.lengthOf(all.series, 7)
    assert.include(all.series[6], { clicks: 3, scans: 0 })
    assert.include(all.series[5], { clicks: 1, scans: 4 })
    assert.equal(all.max, 5)
    assert.deepEqual(
      all.top.map(({ code: name, total }) => [name, total]),
      [
        ['code', 5],
        ['lien', 4],
      ]
    )

    // Sur 90 jours, une colonne par semaine
    const long = await getAnalytics({ userId: alice.id, days: 90 })
    assert.lengthOf(long.series, 13)
    assert.include(long.series[12], { label: long.series[12].label, clicks: 5, scans: 4 })
    assert.equal(long.total.value, 61)

    const qrOnly = await getAnalytics({ userId: alice.id, days: 7, isQr: true })
    assert.equal(qrOnly.total.value, 5)
    const oneLink = await getAnalytics({ userId: alice.id, days: 7, urlId: link.id })
    assert.equal(oneLink.total.value, 4)
  })

  test('l’onglet Analyses montre tout, et mène à la page de chaque lien', async ({
    client,
    assert,
  }) => {
    const [alice, bob] = [await createUser('alice'), await createUser('bob')]
    const link = await createUrl('le-mien', alice.id)
    const code = await createUrl('mon-qr', alice.id, true)
    await visit(link, 0, 1)
    await visit(code, 0, 1, 1)
    await visit(await createUrl('secret-de-bob', bob.id), 0, 1)

    for (const query of ['', 'jours=5000&type=x', 'jours[]=7&type[]=qr']) {
      const page = await client.get(`/analytics?${query}`).loginAs(alice)
      page.assertStatus(200)
      page.assertTextIncludes(`/links/${link.id}?jours=30`)
      page.assertTextIncludes(`/qr-codes/${code.id}?jours=30`)
      assert.notInclude(page.text(), 'secret-de-bob')
    }
  })

  test('chaque lien et chaque QR code a sa page', async ({ client, assert }) => {
    const alice = await createUser('alice')
    const link = await createUrl('le-mien', alice.id)
    const code = await createUrl('mon-qr', alice.id, true)
    await visit(link, 0, 1)

    const linkPage = await client.get(`/links/${link.id}?jours=7`).loginAs(alice)
    linkPage.assertStatus(200)
    linkPage.assertTextIncludes('Analyses du lien')
    linkPage.assertTextIncludes('le-mien')
    linkPage.assertTextIncludes(`/links/${link.id}?jours=90#analyses`)
    assert.notInclude(linkPage.text(), 'mon-qr')

    const qrPage = await client.get(`/qr-codes/${code.id}`).loginAs(alice)
    qrPage.assertStatus(200)
    qrPage.assertTextIncludes('Analyses du QR code')
    qrPage.assertTextIncludes('Personnaliser')
    qrPage.assertTextIncludes('Aucune visite pendant cette période')
  })

  test('la page d’un autre, ou du mauvais type, est introuvable', async ({ client }) => {
    const [alice, bob] = [await createUser('alice'), await createUser('bob')]
    const other = await createUrl('secret-de-bob', bob.id)
    const code = await createUrl('mon-qr', alice.id, true)

    for (const path of [`/links/${other.id}`, `/links/${code.id}`, '/links/abc', '/qr-codes/999']) {
      const page = await client.get(path).loginAs(alice)
      page.assertStatus(404)
    }
    const visitor = await client.get(`/links/${other.id}`).redirects(0)
    visitor.assertStatus(302)
  })

  test('marche sans aucune visite', async ({ client }) => {
    const alice = await createUser('alice')
    const page = await client.get('/analytics').loginAs(alice)
    page.assertTextIncludes('Aucune visite pendant cette période')
  })
})
