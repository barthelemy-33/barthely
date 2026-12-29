import { test } from '@japa/runner'
import type { ApiClient } from '@japa/api-client'
import Url from '#models/url'
import type User from '#models/user'
import { getClickStats } from '#services/click_stats'
import { createUser, isolateTests } from '#tests/helpers'

test.group('Liens WhatsApp', (group) => {
  isolateTests(group)

  const create = (client: ApiClient, data: object, user?: User) => {
    const request = client
      .post('/urls/whatsapp')
      .json({ phone: '0812345678', ...data })
      .accept('json')
      .withCsrfToken()
    if (user) {
      request.loginAs(user)
    }
    return request
  }

  test('un visiteur obtient un lien et un QR code qui ouvrent la discussion', async ({
    client,
    assert,
  }) => {
    const message = 'Bonjour 👋🏾\nC’est pour « l’été » & 50 % ?'
    const created = await create(client, { message, shortUrl: 'ma-boutique' })
    created.assertStatus(200)
    assert.equal(created.body().label, 'bart.ly/ma-boutique')
    assert.isTrue(created.body().isWhatsapp)
    assert.isTrue(created.body().qrCode.startsWith('data:image/png'))

    const visit = await client.get('/ma-boutique').redirects(0)
    visit.assertStatus(302)
    const target = new URL(visit.header('location')!)
    assert.equal(target.origin + target.pathname, 'https://wa.me/243812345678')
    assert.equal(target.searchParams.get('text'), message)
  })

  test('clics et scans sont comptés, et le QR code reste sur la page', async ({
    client,
    assert,
  }) => {
    const alice = await createUser('alice')
    const created = await create(client, { shortUrl: 'ma-boutique' }, alice)
    const url = await Url.firstOrFail()
    assert.equal(url.title, 'WhatsApp +243812345678')
    assert.isFalse(url.isQr)

    await client.get('/ma-boutique').redirects(0)
    await client.get('/ma-boutique?qr').redirects(0)
    const stats = await getClickStats([url.id])
    assert.deepInclude(stats.get(url.id)!, { total: 2, scans: 1 })

    const details = await client.get(created.body().detailsPath).loginAs(alice)
    details.assertStatus(200)
    details.assertTextIncludes('download="qr-ma-boutique.svg"')
    const list = await client.get('/links').loginAs(alice)
    list.assertTextIncludes('2 visites, dont 1 par QR code')
  })

  test('garde le titre choisi', async ({ client, assert }) => {
    await create(client, { title: 'Commandes' }, await createUser('alice'))
    const url = await Url.firstOrFail()
    assert.equal(url.title, 'Commandes')
  })

  test('refuse {name}')
    .with([
      { name: 'un numéro faux', data: { phone: '12345' }, message: /Numéro incorrect/ },
      { name: 'un numéro vide', data: { phone: '' }, message: /obligatoire/ },
      { name: 'un message de 1001 lettres', data: { message: 'a'.repeat(1001) }, message: /1000/ },
      { name: 'trop d’emojis', data: { message: '👋'.repeat(400) }, message: /trop long/ },
      { name: 'un code réservé', data: { shortUrl: 'Menu' }, message: /réservé/ },
    ])
    .run(async ({ client, assert }, { data, message }) => {
      const response = await create(client, data)
      response.assertStatus(422)
      const { errors, message: text = errors?.[0].message } = response.body()
      assert.match(text, message)
      assert.lengthOf(await Url.all(), 0)
    })

  test('partage la limite de création des visiteurs', async ({ client }) => {
    for (let i = 0; i < 20; i++) {
      await create(client, {})
    }
    const blocked = await create(client, {})
    blocked.assertStatus(429)
  })
})
