import { test } from '@japa/runner'
import router from '@adonisjs/core/services/router'
import db from '@adonisjs/lucid/services/db'
import type { ApiClient } from '@japa/api-client'
import Url from '#models/url'
import User from '#models/user'
import { createUser, isolateTests } from '#tests/helpers'
import { isReservedCode } from '../../app/utils/reserved_codes.js'

test.group('Codes des liens', (group) => {
  isolateTests(group)

  const createUrl = (shortUrl: string, user: User) =>
    Url.create({ shortUrl, originalUrl: 'https://example.com', userId: user.id })
  const create = (client: ApiClient, shortUrl: string, originalUrl = 'https://example.com') =>
    client.post('/urls').json({ originalUrl, shortUrl }).accept('json').withCsrfToken()

  test('un code supprimé n’est jamais redonné', async ({ client }) => {
    const [alice, bob] = [await createUser('alice'), await createUser('bob')]
    const url = await createUrl('affiche', alice)
    await client.delete(`/urls/${url.id}`).loginAs(alice).withCsrfToken()

    const reuse = await create(client, 'affiche')
    reuse.assertStatus(409)
    reuse.assertBodyContains({
      message: 'Ce code a déjà servi à un autre lien : choisis-en un nouveau',
    })
    const other = await createUrl('autre', bob)
    const rename = await client
      .put(`/urls/${other.id}`)
      .json({ shortUrl: 'affiche' })
      .loginAs(bob)
      .withCsrfToken()
    rename.assertStatus(409)
    const token = await User.apiKeys.create(bob, ['*'], { name: 'test' })
    const api = await client
      .post('/api/v1/links')
      .bearerToken(token.value!.release())
      .json({ originalUrl: 'https://example.com', shortCode: 'affiche' })
    api.assertStatus(409)
  })

  test('supprimer un compte garde ses codes, sans rien sur la personne', async ({
    client,
    assert,
  }) => {
    const alice = await createUser('alice')
    await createUrl('affiche', alice)
    await alice.delete()

    assert.lengthOf(await Url.all(), 0)
    const [row] = await db.from('retired_codes')
    assert.sameMembers(Object.keys(row), ['code', 'retired_at'])
    const reuse = await create(client, 'affiche')
    reuse.assertStatus(409)
  })

  test('un code changé n’est pas redonné, mais les autres réglages ne bloquent rien', async ({
    client,
    assert,
  }) => {
    const alice = await createUser('alice')
    const url = await createUrl('avant', alice)
    const edit = (data: object) =>
      client.put(`/urls/${url.id}`).json(data).loginAs(alice).withCsrfToken()

    await edit({ shortUrl: 'avant', title: 'Affiche' })
    assert.lengthOf(await db.from('retired_codes'), 0)
    await edit({ shortUrl: 'apres' })
    const reuse = await create(client, 'avant')
    reuse.assertStatus(409)
  })

  test('un code expiré reste pris', async ({ client }) => {
    const alice = await createUser('alice')
    const url = await createUrl('ancien', alice)
    await db.from('urls').where('id', url.id).update({ expires_on: '2020-01-01' })
    const reuse = await create(client, 'ancien')
    reuse.assertStatus(409)
  })

  test('refuse le code réservé {$self}')
    .with(['login', 'Login', 'ADMIN', 'api', 'Concert', 'menu', 'PROMO', 'cours'])
    .run(async ({ client }, code) => {
      const response = await create(client, code)
      response.assertStatus(422)
      response.assertBodyContains({
        errors: [{ message: "Ce code est réservé par l'application" }],
      })
    })

  test('toutes les pages du site ont leur code réservé', ({ assert }) => {
    const missing: string[] = []
    for (const routes of Object.values(router.toJSON())) {
      for (const { pattern } of routes) {
        const [code] = pattern.split('/').filter(Boolean)
        if (code && !code.startsWith(':') && !isReservedCode(code)) {
          missing.push(code)
        }
      }
    }
    assert.isEmpty(missing)
  })

  test('un ancien lien au code devenu réservé reste modifiable', async ({ client, assert }) => {
    const alice = await createUser('alice')
    const url = await createUrl('menu', alice)
    const response = await client
      .put(`/urls/${url.id}`)
      .json({ shortUrl: 'menu', title: 'Carte' })
      .loginAs(alice)
      .withCsrfToken()
    response.assertStatus(200)
    await url.refresh()
    assert.equal(url.title, 'Carte')
  })

  test('refuse un lien vers Barthely : {$self}')
    .with([
      'https://bart.ly/abc',
      'http://BART.LY',
      'https://www.bart.ly./x',
      'https://bart.ly:8443/x',
    ])
    .run(async ({ client }, address) => {
      const response = await create(client, 'boucle', address)
      response.assertStatus(422)
    })

  test('accepte un site au nom ressemblant', async ({ client }) => {
    const response = await create(client, 'voisin', 'https://bart.ly.example.com/bart.ly')
    response.assertStatus(200)
  })

  test('redirige en 302, sans que le navigateur le retienne', async ({ client }) => {
    await createUrl('affiche', await createUser('alice'))
    const response = await client.get('/affiche').redirects(0)
    response.assertStatus(302)
    response.assertHeader('cache-control', 'no-store')
  })

  test('limite « mot de passe oublié » par adresse, avec ou sans compte', async ({ client }) => {
    for (const email of ['personne@example.com', 'inconnu@example.com']) {
      const ask = (address: string) =>
        client.post('/forgot-password').json({ email: address }).withCsrfToken()
      for (let i = 0; i < 3; i++) {
        const response = await ask(email)
        response.assertStatus(200)
      }
      const blocked = await ask(email.toUpperCase())
      blocked.assertStatus(429)
      blocked.assertBodyContains({
        message: 'Trop de demandes pour cette adresse, réessaie dans une heure',
      })
    }
  })
})
