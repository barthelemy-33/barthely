import { test } from '@japa/runner'
import User from '#models/user'
import {
  findOrCreateGoogleUser,
  linkGoogleAccount,
  type GoogleProfile,
} from '#services/google_account'
import { createUser, isolateTests } from '#tests/helpers'

const profile: GoogleProfile = {
  id: 'google-1',
  name: 'Alice Google',
  email: 'alice@example.com',
  emailVerified: true,
}

test.group('Connexion avec Google', (group) => {
  isolateTests(group)

  test('crée un compte sans mot de passe, puis le retrouve', async ({ assert }) => {
    const first = await findOrCreateGoogleUser(profile, true)
    const second = await findOrCreateGoogleUser({ ...profile, email: 'nouvelle@example.com' }, true)

    assert.property(first, 'user')
    assert.property(second, 'user')
    const users = await User.all()
    assert.lengthOf(users, 1)
    assert.isNull(users[0].password)
    assert.equal(users[0].username, 'alice')
  })

  test('la page de connexion ne crée jamais de compte', async ({ assert }) => {
    assert.property(await findOrCreateGoogleUser(profile, false), 'error')
    assert.lengthOf(await User.all(), 0)

    await findOrCreateGoogleUser(profile, true)
    assert.property(await findOrCreateGoogleUser(profile, false), 'user')
  })

  test('retient si la demande vient de la page d’inscription', async ({ client }) => {
    const login = await client.get('/auth/google/redirect').redirects(0)
    login.assertSession('googleSignup', false)
    const signup = await client.get('/auth/google/redirect?inscription').redirects(0)
    signup.assertSession('googleSignup', true)
  })

  test('choisit un autre nom d’utilisateur s’il est déjà pris', async ({ assert }) => {
    await createUser('alice')
    await findOrCreateGoogleUser({ ...profile, email: 'alice@autre.example' }, true)
    const user = await User.findByOrFail('googleId', profile.id)
    assert.match(user.username, /^alice.{4}$/)
  })

  test('ne prend jamais le contrôle d’un compte qui a le même email', async ({ assert }) => {
    const alice = await createUser('alice')
    const result = await findOrCreateGoogleUser({ ...profile, email: 'Alice@Example.com' }, true)

    assert.property(result, 'error')
    await alice.refresh()
    assert.isNull(alice.googleId)
  })

  test('refuse un email Google non vérifié', async ({ assert }) => {
    const result = await findOrCreateGoogleUser({ ...profile, emailVerified: false }, true)
    assert.property(result, 'error')
    assert.lengthOf(await User.all(), 0)
  })

  test('relie Google à un compte connecté, mais pas à deux comptes', async ({ assert }) => {
    const [alice, bob] = [await createUser('alice'), await createUser('bob')]
    assert.property(await linkGoogleAccount(alice, profile), 'user')
    assert.property(await linkGoogleAccount(bob, profile), 'error')
  })

  test('un compte Google ne s’ouvre pas avec un mot de passe', async ({ client }) => {
    await findOrCreateGoogleUser(profile, true)
    const response = await client
      .post('/login')
      .json({ email: profile.email, password: 'null' })
      .withCsrfToken()
    response.assertStatus(401)
  })

  test('envoie vers Google et refuse un retour falsifié', async ({ client, assert }) => {
    const redirect = await client.get('/auth/google/redirect').redirects(0)
    redirect.assertStatus(302)
    const url = new URL(redirect.header('location')!)
    assert.equal(url.host, 'accounts.google.com')
    assert.equal(url.searchParams.get('redirect_uri'), 'http://localhost:3333/auth/google/callback')

    const callback = await client.get('/auth/google/callback?code=x&state=faux').redirects(0)
    callback.assertStatus(302)
    callback.assertHeader('location', '/login')
    assert.lengthOf(await User.all(), 0)
  })
})
