import { test } from '@japa/runner'
import hash from '@adonisjs/core/services/hash'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import env from '#start/env'
import Url from '#models/url'
import { getAnalytics } from '#services/analytics'
import { recordClick } from '#services/click_stats'
import { createUser, isolateTests } from '#tests/helpers'
import { deviceOf } from '../../app/utils/visit_origin.js'

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-A155F) Chrome/140.0 Mobile Safari/537.36'

test.group('Appareils et sources', (group) => {
  isolateTests(group)

  const createUrl = async (data: object = {}) => {
    const alice = await createUser('alice')
    return Url.create({
      shortUrl: 'menu',
      originalUrl: 'https://example.com',
      userId: alice.id,
      ...data,
    })
  }
  const originsOf = async (url: Url) => {
    const rows = await db.from('url_origins').where('url_id', url.id).orderBy('kind')
    return rows.map((row) => [row.name, row.visits])
  }

  test('reconnaît un appareil : {name}')
    .with([
      { name: 'Android', device: 'mobile', agent: ANDROID },
      {
        name: 'iPhone',
        device: 'mobile',
        agent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile Safari',
      },
      {
        name: 'Opera Mini',
        device: 'mobile',
        agent: 'Opera/9.80 (Android; Opera Mini/80.0/191.0; U; fr) Presto/2.12 Version/12.16',
      },
      {
        name: 'tablette Android',
        device: 'tablet',
        agent: 'Mozilla/5.0 (Linux; Android 14; SM-X200) Chrome/140.0 Safari/537.36',
      },
      { name: 'iPad', device: 'tablet', agent: 'Mozilla/5.0 (iPad; CPU OS 12_0) Mobile Safari' },
      { name: 'Linux', device: 'desktop', agent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0' },
      { name: 'inconnu', device: 'desktop', agent: '' },
    ])
    .run(({ assert }, { agent, device }) => {
      assert.equal(deviceOf(agent), device)
    })

  test('reconnaît une source : {referer} → {source}')
    .with([
      { referer: '', source: 'direct' },
      { referer: 'pas une adresse', source: 'direct' },
      { referer: `${env.get('APP_URL')}/links`, source: 'direct' },
      { referer: 'https://l.facebook.com/l.php?u=x', source: 'facebook' },
      { referer: 'https://t.co/abc', source: 'x' },
      { referer: 'https://www.google.cd/', source: 'google' },
      { referer: 'https://www.google.co.uk/', source: 'google' },
      { referer: 'https://mail.google.com/', source: 'email' },
      { referer: 'android-app://com.google.android.gm/', source: 'email' },
      { referer: 'android-app://org.telegram.messenger/', source: 'telegram' },
      { referer: 'https://facebook.com.exemple.net/secret', source: 'other' },
      { referer: '', source: 'instagram', agent: `${ANDROID} Instagram 350.0.0.1 Android` },
      { referer: '', source: 'facebook', agent: `${ANDROID} [FB_IAB/FB4A;FBAV/480.0;]` },
    ])
    .run(async ({ client, assert }, { referer, source, agent = ANDROID }) => {
      const url = await createUrl()
      await client.get('/menu').headers({ referer, 'user-agent': agent }).redirects(0)
      assert.deepEqual(await originsOf(url), [
        ['mobile', 1],
        [source, 1],
      ])
    })

  test('un lien protégé garde la source trouvée avant le mot de passe', async ({
    client,
    assert,
  }) => {
    const url = await createUrl()
    await url.merge({ password: await hash.make('sesame') }).save()
    const page = await client.get('/menu').header('referer', 'https://www.facebook.com/')
    page.assertTextIncludes('name="source" value="facebook"')
    assert.isEmpty(await originsOf(url))

    const unlock = (form: Record<string, string>, path = '/menu') =>
      client
        .post(path)
        .form(form)
        .headers({ 'referer': `${env.get('APP_URL')}/menu`, 'user-agent': ANDROID })
        .withCsrfToken()
        .redirects(0)
    const wrong = await unlock({ password: 'faux', source: 'facebook' })
    wrong.assertTextIncludes('name="source" value="facebook"')
    await unlock({ password: 'sesame', source: 'facebook' })
    assert.deepEqual(await originsOf(url), [
      ['mobile', 1],
      ['facebook', 1],
    ])
    // Une valeur inventée n'est jamais enregistrée
    await unlock({ password: 'sesame', source: 'toString' })
    const origins = await originsOf(url)
    assert.sameMembers(
      origins.map(([name]) => name),
      ['mobile', 'facebook', 'direct']
    )
  })

  test('montre la répartition de la période, sans les visites des autres', async ({
    client,
    assert,
  }) => {
    const url = await createUrl()
    const bob = await createUser('bob')
    const other = await createOther(bob.id)
    for (const source of ['facebook', 'facebook', 'google'] as const) {
      await recordClick(url.id, { source, device: 'mobile' })
    }
    await recordClick(url.id, { source: 'qr', device: 'tablet' })
    await recordClick(other.id, { source: 'tiktok' })
    // Deux visites d'avant cette nouveauté
    const day = DateTime.utc().minus({ days: 2 }).toISODate()
    await db.table('url_clicks').insert({ url_id: url.id, day, clicks: 2 })

    const stats = await getAnalytics({ userId: url.userId!, days: 7 })
    assert.deepEqual(stats.devices, [
      { label: 'Mobile', visits: 3, percent: 75 },
      { label: 'Tablette', visits: 1, percent: 25 },
    ])
    assert.deepEqual(
      stats.sources.map(({ label, percent }) => [label, percent]),
      [
        ['Facebook', 50],
        ['Google', 25],
        ['QR code scanné', 25],
      ]
    )
    assert.equal(stats.unknown, 2)
    assert.equal(stats.scans.value, 1)

    const owner = await url.related('user').query().firstOrFail()
    for (const path of ['/analytics', `/links/${url.id}`]) {
      const page = await client.get(path).loginAs(owner)
      page.assertStatus(200)
      page.assertTextIncludes('Appareils')
      page.assertTextIncludes('Facebook')
      page.assertTextIncludes('2 visites plus anciennes')
      assert.notInclude(page.text(), 'TikTok')
    }
  })

  const createOther = (userId: number) =>
    Url.create({ shortUrl: 'chez-bob', originalUrl: 'https://example.com', userId })
})
