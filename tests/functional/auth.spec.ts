import { test } from '@japa/runner'
import mail from '@adonisjs/mail/services/main'
import hash from '@adonisjs/core/services/hash'
import { DateTime } from 'luxon'
import Url from '#models/url'
import User from '#models/user'
import ResetPasswordNotification from '#mails/reset_password_notification'
import { hashResetToken } from '#services/reset_token'
import { createUser, isolateTests } from '#tests/helpers'

const alice = {
  fullName: 'Alice Test',
  email: 'alice@example.com',
  password: 'secret1',
}

// « alice » a un ancien mot de passe de 7 caractères ; un nouveau compte en demande 8
const newcomer = { ...alice, password: 'secret12' }

test.group('Inscription et connexion', (group) => {
  isolateTests(group)
  group.each.teardown(() => mail.restore())

  test('crée un compte sans jamais renvoyer le mot de passe', async ({ client, assert }) => {
    mail.fake()
    const response = await client.post('/register').json(newcomer).withCsrfToken()

    response.assertStatus(200)
    assert.notProperty(response.body().user, 'password')
    const user = await User.findByOrFail('email', alice.email)
    assert.isTrue(await hash.verify(user.password!, newcomer.password))
  })

  test('refuse un email déjà utilisé', async ({ client, assert }) => {
    await createUser('alice')
    const response = await client.post('/register').json(newcomer).accept('json').withCsrfToken()

    response.assertStatus(422)
    assert.equal(response.body().errors[0].field, 'email')
  })

  test('crée le nom d’utilisateur à partir de l’email', async ({ client, assert }) => {
    mail.fake()
    const register = async (email: string) => {
      const response = await client
        .post('/register')
        .json({ ...newcomer, email })
        .withCsrfToken()
      response.assertStatus(200)
      return response.body().user.username
    }
    assert.equal(await register('alice@example.com'), 'alice')
    // Déjà pris : on ajoute 4 caractères
    assert.match(await register('alice@example.org'), /^alice.{4}$/)
  })

  test('les liens créés avant la connexion rejoignent le compte', async ({ client, assert }) => {
    const user = await createUser('alice')
    const guestLink = await Url.create({
      shortUrl: 'avant',
      originalUrl: 'https://example.com',
      userId: null,
    })
    const response = await client
      .post('/login')
      .json({ email: alice.email, password: alice.password })
      .withSession({ guestUrlIds: [guestLink.id] })
      .withCsrfToken()

    response.assertStatus(200)
    await guestLink.refresh()
    assert.equal(guestLink.userId, user.id)
  })

  test('le lien d’un autre compte ne change jamais de propriétaire', async ({ client, assert }) => {
    const bob = await createUser('bob')
    const link = await Url.create({
      shortUrl: 'bob1',
      originalUrl: 'https://example.com',
      userId: bob.id,
    })
    await createUser('alice')
    const response = await client
      .post('/login')
      .json({ email: alice.email, password: alice.password })
      .withSession({ guestUrlIds: [link.id] })
      .withCsrfToken()
    response.assertStatus(200)

    await link.refresh()
    assert.equal(link.userId, bob.id)
  })

  test('accepte le bon mot de passe et refuse le mauvais', async ({ client }) => {
    await createUser('alice')
    const login = (password: string) =>
      client.post('/login').json({ email: alice.email, password }).withCsrfToken()

    const accepted = await login('secret1')
    accepted.assertStatus(200)
    const refused = await login('mauvais')
    refused.assertStatus(401)
  })

  test('envoie vers la page d’accueil du compte si on est déjà connecté', async ({ client }) => {
    const user = await createUser('alice')
    for (const page of ['/login', '/register']) {
      const visitor = await client.get(page).redirects(0)
      visitor.assertStatus(200)
      const connected = await client.get(page).loginAs(user).redirects(0)
      connected.assertStatus(302)
      connected.assertHeader('location', '/home')
    }
  })
})

test.group('Mot de passe', (group) => {
  isolateTests(group)
  group.each.teardown(() => mail.restore())

  test('« mot de passe oublié » ne révèle pas qui a un compte', async ({ client, assert }) => {
    const { mails } = mail.fake()
    await createUser('alice')
    const ask = (email: string) => client.post('/forgot-password').json({ email }).withCsrfToken()

    const known = await ask(alice.email)
    const unknown = await ask('inconnu@example.com')

    assert.equal(known.status(), 200)
    assert.equal(unknown.status(), 200)
    assert.deepEqual(known.body(), unknown.body())
    mails.assertQueuedCount(ResetPasswordNotification, 1)
    const [{ message }] = mails.queued((item) => item instanceof ResetPasswordNotification)
    const { html, text } = message.toJSON().message
    assert.match(String(html), /href="[^"]+reset-password\?token=[\w-]+"/)
    assert.match(String(text), /reset-password\?token=[\w-]+/)
  })

  test('le jeton marche une seule fois et n’est pas stocké en clair', async ({
    client,
    assert,
  }) => {
    const user = await createUser('alice')
    user.merge({
      resetToken: hashResetToken('jeton'),
      resetTokenExpiresAt: DateTime.now().plus({ hours: 1 }),
    })
    await user.save()
    assert.notEqual(user.resetToken, 'jeton')

    const reset = () =>
      client.post('/reset-password').json({ token: 'jeton', password: 'nouveau1' }).withCsrfToken()

    const first = await reset()
    first.assertStatus(200)
    await user.refresh()
    assert.isTrue(await hash.verify(user.password!, 'nouveau1'))

    const second = await reset()
    second.assertStatus(400)
  })

  test('refuse un jeton expiré', async ({ client }) => {
    const user = await createUser('alice')
    user.merge({
      resetToken: hashResetToken('jeton'),
      resetTokenExpiresAt: DateTime.now().minus({ minutes: 1 }),
    })
    await user.save()

    const response = await client
      .post('/reset-password')
      .json({ token: 'jeton', password: 'nouveau1' })
      .withCsrfToken()
    response.assertStatus(400)
  })

  test('changer de mot de passe demande l’actuel', async ({ client, assert }) => {
    const user = await createUser('alice')
    const change = (currentPassword: string) =>
      client
        .post('/change-password')
        .json({ currentPassword, newPassword: 'nouveau1' })
        .loginAs(user)
        .withCsrfToken()

    const refused = await change('mauvais')
    refused.assertStatus(400)
    const accepted = await change('secret1')
    accepted.assertStatus(200)
    await user.refresh()
    assert.isTrue(await hash.verify(user.password!, 'nouveau1'))
  })

  test('refuse un nouveau mot de passe de 7 caractères : {$self}')
    .with(['/register', '/change-password', '/reset-password'])
    .run(async ({ client, assert }, path) => {
      const user = await createUser('bob')
      const before = user.password
      const response = await client
        .post(path)
        .json({
          ...alice,
          password: 'court12',
          token: 'jeton',
          currentPassword: 'secret1',
          newPassword: 'court12',
        })
        .accept('json')
        .loginAs(user)
        .withCsrfToken()
      response.assertStatus(422)
      assert.match(response.body().errors[0].message, /au moins 8 caractères/)
      await user.refresh()
      assert.equal(user.password, before)
      assert.isNull(await User.findBy('email', alice.email))
    })

  test('un ancien compte garde son mot de passe court, puis en choisit un plus long', async ({
    client,
  }) => {
    await createUser('alice')
    const login = (password: string) =>
      client.post('/login').json({ email: alice.email, password }).withCsrfToken()

    const old = await login('secret1')
    old.assertStatus(200)
    const change = await client
      .post('/change-password')
      .json({ currentPassword: 'secret1', newPassword: 'secret12' })
      .withSession(old.session())
      .withCsrfToken()
    change.assertStatus(200)
    const refused = await login('secret1')
    refused.assertStatus(401)
    const fresh = await login('secret12')
    fresh.assertStatus(200)
  })

  test('refuse sans jeton CSRF : {method} {path}')
    .with([
      { method: 'POST', path: '/register' },
      { method: 'POST', path: '/login' },
      { method: 'POST', path: '/logout' },
      { method: 'POST', path: '/forgot-password' },
      { method: 'POST', path: '/reset-password' },
      { method: 'POST', path: '/change-password' },
      { method: 'POST', path: '/verify-email' },
      { method: 'PUT', path: '/profile' },
      { method: 'POST', path: '/api-keys' },
      { method: 'POST', path: '/webhooks' },
      { method: 'DELETE', path: '/urls/1' },
    ])
    .run(async ({ client }, { method, path }) => {
      const user = await createUser('alice')
      const response = await client.request(path, method).json({}).loginAs(user)
      response.assertStatus(403)
    })
})
