import { test } from '@japa/runner'
import Url from '#models/url'
import { createUser, isolateTests } from '#tests/helpers'

test.group('Création de liens', (group) => {
  isolateTests(group)

  test('un visiteur sans compte obtient un lien ou un QR code', async ({ client, assert }) => {
    const response = await client
      .post('/urls')
      .json({ originalUrl: 'https://example.com/page' })
      .withCsrfToken()

    response.assertStatus(200)
    assert.match(response.body().label, /^bart\.ly\/[A-Za-z0-9]{6}$/)
    assert.isNull(response.body().qrCode)
    const qrCode = await client
      .post('/urls')
      .json({ originalUrl: 'https://example.com/page', isQr: true })
      .withCsrfToken()
    assert.isTrue(qrCode.body().qrCode.startsWith('data:image/png'))
    assert.isNull(qrCode.body().detailsPath)
    const url = await Url.firstOrFail()
    assert.isNull(url.userId)
  })

  test('un utilisateur connecté reçoit aussi la page de détails', async ({ client, assert }) => {
    const alice = await createUser('alice')
    for (const [isQr, list] of [
      [false, 'links'],
      [true, 'qr-codes'],
    ]) {
      const response = await client
        .post('/urls')
        .json({ originalUrl: 'https://example.com', isQr })
        .loginAs(alice)
        .withCsrfToken()
      const url = await Url.query().orderBy('id', 'desc').firstOrFail()
      assert.equal(response.body().detailsPath, `/${list}/${url.id}`)
      const page = await client.get(response.body().detailsPath).loginAs(alice)
      page.assertStatus(200)
    }
  })

  test('accepte une adresse de 2048 caractères, et la garde entière', async ({
    client,
    assert,
  }) => {
    const longUrl = 'https://example.com/?q='.padEnd(2048, 'a')
    const alice = await createUser('alice')
    const created = await client
      .post('/urls')
      .json({ originalUrl: longUrl })
      .loginAs(alice)
      .withCsrfToken()
    created.assertStatus(200)

    const url = await Url.firstOrFail()
    const visit = await client.get(`/${url.shortUrl}`).redirects(0)
    assert.equal(visit.header('location'), longUrl)

    const otherUrl = 'https://example.org/?q='.padEnd(2048, 'b')
    const updated = await client
      .put(`/urls/${url.id}`)
      .json({ originalUrl: otherUrl })
      .loginAs(alice)
      .withCsrfToken()
    updated.assertStatus(200)
    await url.refresh()
    assert.equal(url.originalUrl, otherUrl)
  })

  test('refuse une adresse invalide : {$self}')
    .with(['', 'pas-une-url', 'javascript:alert(1)', `https://example.com/${'a'.repeat(2048)}`])
    .run(async ({ client }, originalUrl) => {
      const response = await client
        .post('/urls')
        .json({ originalUrl })
        .accept('json')
        .withCsrfToken()
      response.assertStatus(422)
    })

  test('refuse un code réservé ou mal formé : {$self}')
    .with(['login', 'goToUrl', 'a/b', '../x'])
    .run(async ({ client }, shortUrl) => {
      const response = await client
        .post('/urls')
        .json({ originalUrl: 'https://example.com', shortUrl })
        .accept('json')
        .withCsrfToken()
      response.assertStatus(422)
    })

  test('refuse un code déjà pris', async ({ client }) => {
    await Url.create({ shortUrl: 'spectacle', originalUrl: 'https://example.com', userId: null })
    const response = await client
      .post('/urls')
      .json({ originalUrl: 'https://example.org', shortUrl: 'spectacle' })
      .withCsrfToken()

    response.assertStatus(409)
    response.assertBodyContains({ message: 'Ce code court est déjà utilisé' })
  })

  test('refuse une requête sans jeton CSRF', async ({ client }) => {
    const response = await client.post('/urls').json({ originalUrl: 'https://example.com' })
    response.assertStatus(403)
  })

  test('bloque un visiteur après 20 liens', async ({ client }) => {
    const create = () =>
      client
        .post('/urls')
        .json({ originalUrl: 'https://example.com' })
        .accept('json')
        .withCsrfToken()

    for (let i = 0; i < 20; i++) {
      const response = await create()
      response.assertStatus(200)
    }
    const blocked = await create()
    blocked.assertStatus(429)
  })
})

test.group('Redirection', (group) => {
  isolateTests(group)

  test('un lien court mène à la bonne adresse', async ({ client }) => {
    await Url.create({ shortUrl: 'menu', originalUrl: 'https://example.com/carte', userId: null })
    const response = await client.get('/menu').redirects(0)

    response.assertStatus(302)
    response.assertHeader('location', 'https://example.com/carte')
  })

  test('/health répond sans être pris pour un lien court', async ({ client }) => {
    const response = await client.get('/health')

    response.assertStatus(200)
    response.assertBody({ status: 'ok' })
  })

  test('un code inconnu répond 404', async ({ client }) => {
    const response = await client.get('/inconnu')
    response.assertStatus(404)
    response.assertTextIncludes('Ce lien n')
  })
})

test.group('Gestion des liens', (group) => {
  isolateTests(group)

  test('l’historique demande un compte', async ({ client }) => {
    const response = await client.get('/urls').accept('json')
    response.assertStatus(401)
  })

  test('on ne voit que ses propres liens', async ({ client, assert }) => {
    const [alice, bob] = [await createUser('alice'), await createUser('bob')]
    await Url.create({ shortUrl: 'a1', originalUrl: 'https://example.com', userId: alice.id })
    await Url.create({ shortUrl: 'b1', originalUrl: 'https://example.com', userId: bob.id })

    const response = await client.get('/urls').loginAs(alice)
    assert.deepEqual(
      response.body().allLink.map((url: Url) => url.shortUrl),
      ['a1']
    )
  })

  test('le propriétaire modifie puis supprime son lien', async ({ client, assert }) => {
    const alice = await createUser('alice')
    const url = await Url.create({
      shortUrl: 'a1',
      originalUrl: 'https://example.com',
      userId: alice.id,
    })

    const update = await client
      .put(`/urls/${url.id}`)
      .json({ originalUrl: 'https://example.org/new', shortUrl: 'a1' })
      .loginAs(alice)
      .withCsrfToken()
    update.assertStatus(200)
    await url.refresh()
    assert.equal(url.originalUrl, 'https://example.org/new')

    const destroy = await client.delete(`/urls/${url.id}`).loginAs(alice).withCsrfToken()
    destroy.assertStatus(200)
    assert.isNull(await Url.find(url.id))
  })

  test('on ne touche pas au lien d’un autre', async ({ client, assert }) => {
    const [alice, bob] = [await createUser('alice'), await createUser('bob')]
    const url = await Url.create({
      shortUrl: 'a1',
      originalUrl: 'https://example.com',
      userId: alice.id,
    })

    const update = await client
      .put(`/urls/${url.id}`)
      .json({ originalUrl: 'https://evil.example' })
      .loginAs(bob)
      .withCsrfToken()
    update.assertStatus(403)

    const destroy = await client.delete(`/urls/${url.id}`).loginAs(bob).withCsrfToken()
    destroy.assertStatus(403)

    await url.refresh()
    assert.equal(url.originalUrl, 'https://example.com')
  })

  test('la liste de tous les liens est réservée aux administrateurs', async ({ client }) => {
    const alice = await createUser('alice')
    const refused = await client.get('/admin/urls').loginAs(alice)
    refused.assertStatus(403)

    const admin = await createUser('admin')
    await admin.merge({ role: 'administrateur' }).save()
    const accepted = await client.get('/admin/urls').loginAs(admin)
    accepted.assertStatus(200)
  })
})
