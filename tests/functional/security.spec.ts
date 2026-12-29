import { readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import type { ApiClient } from '@japa/api-client'
import type { SessionData } from '@adonisjs/session/types'
import User from '#models/user'
import Webhook from '#models/webhook'
import { createResetToken } from '#services/reset_token'
import { createUser, isolateTests } from '#tests/helpers'

test.group('Sécurité', (group) => {
  isolateTests(group)

  // La session d'un appareil, telle qu'un voleur pourrait la copier
  const connect = async (client: ApiClient): Promise<SessionData> => {
    const response = await client
      .post('/login')
      .json({ email: 'alice@example.com', password: 'secret1' })
      .withCsrfToken()
    response.assertStatus(200)
    return response.session()
  }
  const statusOf = async (client: ApiClient, session: SessionData) => {
    const page = await client.get('/profile').withSession(session).redirects(0)
    return page.status()
  }

  test('une session copiée ne marche plus après la déconnexion', async ({ client, assert }) => {
    await createUser('alice')
    const [phone, laptop] = [await connect(client), await connect(client)]
    assert.equal(await statusOf(client, phone), 200)

    await client.post('/logout').withSession(phone).withCsrfToken()
    assert.equal(await statusOf(client, phone), 302)
    assert.equal(await statusOf(client, laptop), 200)
  })

  test('changer de mot de passe déconnecte les autres appareils', async ({ client, assert }) => {
    await createUser('alice')
    const [thief, owner] = [await connect(client), await connect(client)]
    const response = await client
      .post('/change-password')
      .json({ currentPassword: 'secret1', newPassword: 'secret22' })
      .withSession(owner)
      .withCsrfToken()
    response.assertStatus(200)
    assert.equal(await statusOf(client, thief), 302)
    // Copie de l'ancienne session de cet appareil
    assert.equal(await statusOf(client, owner), 302)
    assert.equal(await statusOf(client, response.session()), 200)
  })

  test('réinitialiser le mot de passe déconnecte tous les appareils', async ({
    client,
    assert,
  }) => {
    const alice = await createUser('alice')
    const session = await connect(client)
    const { token, hash } = createResetToken()
    await alice
      .merge({ resetToken: hash, resetTokenExpiresAt: DateTime.now().plus({ hours: 1 }) })
      .save()
    const response = await client
      .post('/reset-password')
      .json({ token, password: 'secret22' })
      .withCsrfToken()
    response.assertStatus(200)
    assert.equal(await statusOf(client, session), 302)
  })

  test('une connexion expire sans activité, et se prolonge sinon', async ({ client, assert }) => {
    await createUser('alice')
    const session = await connect(client)
    const expiresIn = (minutes: number) =>
      db.from('logins').update({ expires_at: DateTime.now().plus({ minutes }).toSQL() })

    await expiresIn(30)
    assert.equal(await statusOf(client, session), 200)
    const login = await db.from('logins').firstOrFail()
    assert.isAbove(login.expires_at.getTime(), Date.now() + 100 * 60_000)

    await expiresIn(-1)
    assert.equal(await statusOf(client, session), 302)
  })

  test('refuse une session sans connexion, ou avec celle d’un autre', async ({
    client,
    assert,
  }) => {
    await createUser('alice')
    const bob = await createUser('bob')
    const session = await connect(client)
    assert.equal(await statusOf(client, { ...session, auth_web: bob.id }), 302)
    assert.equal(await statusOf(client, { auth_web: bob.id }), 302)
  })

  test('un visiteur n’écrit rien dans la base', async ({ client, assert }) => {
    await client.get('/login')
    assert.lengthOf(await db.from('logins'), 0)
  })

  test('limite les essais du mot de passe actuel', async ({ client }) => {
    const alice = await createUser('alice')
    const change = () =>
      client
        .post('/change-password')
        .json({ currentPassword: 'faux', newPassword: 'secret22' })
        .loginAs(alice)
        .withCsrfToken()
    for (let i = 0; i < 20; i++) {
      const response = await change()
      response.assertStatus(400)
    }
    const blocked = await change()
    blocked.assertStatus(429)
  })

  test('ne garde pas un fichier envoyé', async ({ client, assert }) => {
    const before = await readdir(tmpdir())
    await client
      .post('/login')
      .file('file', Buffer.from('contenu'), { filename: 'photo.png' })
      .withCsrfToken()
    const after = await readdir(tmpdir())
    assert.isEmpty(after.filter((name) => !before.includes(name) && name.endsWith('.png')))
    assert.isAtMost(after.length, before.length)
  })

  test('répond sans panne à {method} {path}')
    .with([
      { method: 'GET', path: '/a%00b', status: 400 },
      { method: 'GET', path: '/links?q=%00', status: 400 },
      { method: 'PUT', path: '/profile', data: { fullName: 'abc\0' }, status: 400 },
      { method: 'POST', path: '/urls', data: { a: [{ b: '\0' }] }, status: 400 },
      { method: 'PUT', path: '/urls/abc', data: {}, status: 404 },
      { method: 'DELETE', path: '/urls/99999999999999', status: 404 },
      // Le texte « \u0000 » écrit en toutes lettres reste permis
      { method: 'PUT', path: '/profile', data: { fullName: String.raw`a\u0000` }, status: 200 },
    ])
    .run(async ({ client }, { method, path, data, status }) => {
      const alice = await createUser('alice')
      const request = client.request(path, method).accept('json').loginAs(alice).withCsrfToken()
      const response = await (data ? request.json(data) : request)
      response.assertStatus(status)
    })

  test('garde la limite de clés et de webhooks', async ({ client, assert }) => {
    const alice = await createUser('alice')
    const create = (path: string, data: object) =>
      client.post(path).json(data).loginAs(alice).withCsrfToken()
    for (let i = 0; i < 6; i++) {
      await create('/api-keys', { name: `clé ${i}` })
      await create('/webhooks', { url: `https://example.com/${i}` })
    }
    const keys = await User.apiKeys.all(alice)
    assert.lengthOf(keys, 5)
    assert.lengthOf(await Webhook.query().where('userId', alice.id), 3)
  })

  test('envoie les protections du navigateur', async ({ client, assert }) => {
    const alice = await createUser('alice')
    const page = await client.get('/profile').loginAs(alice)
    assert.include(page.header('content-security-policy'), "default-src 'self'")
    // Sinon un lien protégé ne pourrait plus ouvrir son site
    assert.notInclude(page.header('content-security-policy'), 'form-action')
    page.assertHeader('referrer-policy', 'strict-origin-when-cross-origin')
    page.assertHeader('cache-control', 'no-store')
  })
})
