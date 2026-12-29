import type { ApiClient } from '@japa/api-client'
import { test } from '@japa/runner'
import mail from '@adonisjs/mail/services/main'
import { DateTime } from 'luxon'
import VerifyEmailNotification from '#mails/verify_email_notification'
import Url from '#models/url'
import User from '#models/user'
import { hashResetToken } from '#services/reset_token'
import { isolateTests } from '#tests/helpers'

const alice = {
  fullName: 'Alice Test',
  username: 'alice',
  email: 'alice@example.com',
  password: 'secret1',
}

test.group('Code de vérification de l’email', (group) => {
  isolateTests(group)
  group.each.teardown(() => mail.restore())

  // Inscrit Alice et lit le code dans l'email envoyé
  const register = async (client: ApiClient) => {
    const { mails } = mail.fake()
    const response = await client.post('/register').json(alice).withCsrfToken()
    response.assertStatus(200)
    const user = await User.findByOrFail('email', alice.email)
    return { user, mails, code: lastCode(mails) }
  }

  const lastCode = (mails: ReturnType<typeof mail.fake>['mails']) => {
    const sent = mails.queued((item) => item instanceof VerifyEmailNotification).at(-1)!
    return sent.message
      .toJSON()
      .message.html!.toString()
      .match(/>(\d{6})</)![1]
  }

  const wrongCode = (code: string) => (code === '000000' ? '111111' : '000000')

  const send = (client: ApiClient, user: User, code: string, session = {}) =>
    client
      .post('/verify-email')
      .json({ code })
      .accept('json')
      .withSession({ pendingUserId: user.id, ...session })
      .withCsrfToken()

  test('l’inscription envoie un code sans connecter', async ({ client, assert }) => {
    const { user, mails, code } = await register(client)
    mails.assertQueued(VerifyEmailNotification, ({ message }) => message.hasTo(alice.email))
    assert.isNull(user.emailVerifiedAt)
    assert.notInclude(user.emailCode!, code)

    const page = await client.get('/verify-email').withSession({ pendingUserId: user.id })
    page.assertTextIncludes(alice.email)
    const links = await client.get('/goToUrl').withSession({ pendingUserId: user.id }).redirects(0)
    links.assertHeader('location', '/login')
  })

  test('le bon code connecte et rattache les liens créés avant', async ({ client, assert }) => {
    const { user, code } = await register(client)
    const link = await Url.create({ shortUrl: 'avant', originalUrl: 'https://example.com' })

    const response = await send(client, user, ` ${code.slice(0, 3)} ${code.slice(3)}`, {
      guestUrlIds: [link.id],
    })
    response.assertStatus(200)
    response.assertSession('auth_web', user.id)
    assert.notProperty(response.body().user, 'emailCode')
    await user.refresh()
    await link.refresh()
    assert.isNotNull(user.emailVerifiedAt)
    assert.isNull(user.emailCode)
    assert.equal(link.userId, user.id)
  })

  test('refuse un code faux, mal écrit ou expiré', async ({ client, assert }) => {
    const { user, code } = await register(client)
    for (const bad of [wrongCode(code), 'abc']) {
      const response = await send(client, user, bad)
      response.assertStatus(422)
    }

    await user.merge({ emailCodeExpiresAt: DateTime.now().minus({ minutes: 1 }) }).save()
    const expired = await send(client, user, code)
    expired.assertStatus(422)
    await user.refresh()
    assert.isNull(user.emailVerifiedAt)
  })

  test('après 5 erreurs, il faut un nouveau code', async ({ client }) => {
    const { user, mails, code } = await register(client)
    for (let i = 0; i < 5; i++) {
      await send(client, user, wrongCode(code))
    }
    const blocked = await send(client, user, code)
    blocked.assertStatus(422)

    const resend = await client
      .post('/verify-email/resend')
      .withSession({ pendingUserId: user.id })
      .withCsrfToken()
    resend.assertStatus(200)
    const accepted = await send(client, user, lastCode(mails))
    accepted.assertStatus(200)
  })

  test('limite les envois à 5 par heure', async ({ client }) => {
    const { user } = await register(client)
    const resend = () =>
      client.post('/verify-email/resend').withSession({ pendingUserId: user.id }).withCsrfToken()
    for (let i = 0; i < 4; i++) {
      const response = await resend()
      response.assertStatus(200)
    }
    const refused = await resend()
    refused.assertStatus(429)
  })

  test('bloque la connexion avant la confirmation', async ({ client, assert }) => {
    const { user, mails } = await register(client)
    const login = (password: string) =>
      client.post('/login').json({ email: alice.email, password }).withCsrfToken()

    const wrong = await login('mauvais')
    wrong.assertStatus(401)
    wrong.assertSessionMissing('pendingUserId')

    const right = await login(alice.password)
    right.assertStatus(403)
    right.assertSession('pendingUserId', user.id)
    right.assertSessionMissing('auth_web')
    // Le premier code est encore valable : pas de deuxième email
    mails.assertQueuedCount(VerifyEmailNotification, 1)
    assert.isTrue(right.body().verifyEmail)
  })

  test('réinitialiser le mot de passe confirme aussi l’adresse', async ({ client, assert }) => {
    const { user } = await register(client)
    await user
      .merge({
        resetToken: hashResetToken('jeton'),
        resetTokenExpiresAt: DateTime.now().plus({ hours: 1 }),
      })
      .save()
    await client
      .post('/reset-password')
      .json({ token: 'jeton', password: 'nouveau1' })
      .withCsrfToken()
    await user.refresh()
    assert.isNotNull(user.emailVerifiedAt)
  })

  test('recommencer l’inscription corrige une adresse mal écrite', async ({ client, assert }) => {
    const { user } = await register(client)
    const again = await client
      .post('/register')
      .json({ ...alice, email: 'alice@example.org' })
      .withSession({ pendingUserId: user.id })
      .withCsrfToken()
    again.assertStatus(200)
    const users = await User.all()
    assert.deepEqual(
      users.map(({ email }) => email),
      ['alice@example.org']
    )
  })

  test('sans inscription en cours, renvoie à la connexion', async ({ client }) => {
    const page = await client.get('/verify-email').redirects(0)
    page.assertHeader('location', '/login')
    const response = await client.post('/verify-email').json({ code: '123456' }).withCsrfToken()
    response.assertStatus(400)
  })
})
