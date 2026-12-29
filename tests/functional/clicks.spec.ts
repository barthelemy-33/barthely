import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import Url from '#models/url'
import { getClickStats, recordClick } from '#services/click_stats'
import { createUser, isolateTests } from '#tests/helpers'

const BROWSER = 'Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0 Safari/537.36'

const createUrl = (shortUrl: string, userId: number | null = null) =>
  Url.create({ shortUrl, originalUrl: 'https://example.com', userId })

const statsOf = async (url: Url) => {
  const stats = await getClickStats([url.id])
  return stats.get(url.id)!
}

test.group('Statistiques de clics', (group) => {
  isolateTests(group)

  test('chaque ouverture ajoute une visite au bon lien', async ({ client, assert }) => {
    const [menu, other] = [await createUrl('menu'), await createUrl('autre')]
    for (let i = 0; i < 2; i++) {
      const response = await client.get('/menu').header('user-agent', BROWSER).redirects(0)
      response.assertStatus(302)
    }

    const stats = await getClickStats([menu.id, other.id])
    assert.equal(stats.get(menu.id)!.total, 2)
    assert.equal(stats.get(menu.id)!.days.at(-1)!.clicks, 2)
    assert.equal(stats.get(other.id)!.total, 0)
  })

  test('ne compte pas {name}')
    .with([
      { name: 'un aperçu WhatsApp', headers: { 'user-agent': 'WhatsApp/2.23.20 A' } },
      { name: 'un robot', headers: { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' } },
      {
        name: 'un préchargement',
        headers: { 'user-agent': BROWSER, 'sec-purpose': 'prefetch;prerender' },
      },
    ])
    .run(async ({ client, assert }, { headers }) => {
      const url = await createUrl('menu')
      const response = await client
        .get('/menu')
        .headers(headers as Record<string, string>)
        .redirects(0)

      response.assertStatus(302)
      const { total } = await statsOf(url)
      assert.equal(total, 0)
    })

  test('compte un téléphone Cubot', async ({ client, assert }) => {
    const url = await createUrl('menu')
    await client
      .get('/menu')
      .header('user-agent', 'Mozilla/5.0 (Linux; Android 13; CUBOT P80) Mobile Safari/537.36')
      .redirects(0)
    const { total } = await statsOf(url)
    assert.equal(total, 1)
  })

  test('distingue les scans des clics', async ({ client, assert }) => {
    const url = await createUrl('menu')
    for (const path of ['/menu', '/menu?qr', '/menu?qr']) {
      await client.get(path).header('user-agent', BROWSER).redirects(0)
    }
    const { total, scans } = await statsOf(url)
    assert.equal(total, 3)
    assert.equal(scans, 2)
  })

  test('le graphique couvre 30 jours et le total garde tout', async ({ assert }) => {
    const url = await createUrl('menu')
    const daysAgo = (days: number) => DateTime.utc().minus({ days }).toISODate()
    await db.table('url_clicks').multiInsert([
      { url_id: url.id, day: daysAgo(30), clicks: 5 },
      { url_id: url.id, day: daysAgo(29), clicks: 4 },
      { url_id: url.id, day: daysAgo(1), clicks: 2 },
    ])

    const { total, recent, days } = await statsOf(url)
    assert.equal(total, 11)
    assert.equal(recent, 6)
    assert.lengthOf(days, 30)
    assert.deepInclude(days[0], { clicks: 4, height: 100 })
    assert.deepInclude(days[28], { clicks: 2, height: 50 })
  })

  test('la liste montre les clics, et supprimer le lien les efface', async ({ client, assert }) => {
    const alice = await createUser('alice')
    const url = await createUrl('menu', alice.id)
    await recordClick(url.id)

    const page = await client.get('/links').loginAs(alice)
    page.assertStatus(200)
    page.assertTextIncludes('Créé le')
    assert.match(page.text(), /\b1\s+clic\b/)

    await client.delete(`/urls/${url.id}`).loginAs(alice).withCsrfToken()
    assert.lengthOf(await db.from('url_clicks').where('url_id', url.id), 0)
  })
})
