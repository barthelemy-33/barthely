import { test } from '@japa/runner'
import Url from '#models/url'
import { createUser, isolateTests } from '#tests/helpers'

// Image PNG transparente de 1 pixel
const LOGO =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='

const createUrl = (userId: number) =>
  Url.create({ shortUrl: 'menu', originalUrl: 'https://example.com', userId })

test.group('QR codes personnalisés', (group) => {
  isolateTests(group)

  test('le propriétaire change les couleurs et le logo, puis retire le logo', async ({
    client,
    assert,
  }) => {
    const alice = await createUser('alice')
    const url = await createUrl(alice.id)
    const save = (logo: string | null) =>
      client
        .put(`/urls/${url.id}/qr`)
        .json({ color: '#5a45ff', background: '#ffffff', logo })
        .loginAs(alice)
        .withCsrfToken()

    const response = await save(LOGO)
    response.assertStatus(200)
    await url.refresh()
    assert.equal(url.qrColor, '#5a45ff')
    assert.equal(url.qrLogo, LOGO)

    // Le logo est lourd : la liste JSON ne le contient pas
    const list = await client.get('/urls').loginAs(alice)
    assert.notProperty(list.body().allLink[0], 'qrLogo')

    await save(null)
    await url.refresh()
    assert.isNull(url.qrLogo)
  })

  test('refuse {name}')
    .with([
      { name: 'un QR code illisible', data: { color: '#ffff00' } },
      { name: 'une couleur invalide', data: { color: '"/><script>' } },
      { name: 'un logo SVG', data: { logo: 'data:image/svg+xml;base64,PHN2Zz4=' } },
      { name: 'un faux PNG', data: { logo: 'data:image/png;base64,PHN2Zz4=' } },
      { name: 'un logo trop lourd', data: { logo: LOGO.replace('==', 'A'.repeat(200_000)) } },
    ])
    .run(async ({ client, assert }, { data }) => {
      const alice = await createUser('alice')
      const url = await createUrl(alice.id)
      const response = await client
        .put(`/urls/${url.id}/qr`)
        .json({ color: '#000000', background: '#ffffff', logo: null, ...data })
        .accept('json')
        .loginAs(alice)
        .withCsrfToken()

      response.assertStatus(422)
      await url.refresh()
      assert.equal(url.qrColor, '#000000')
      assert.isNull(url.qrLogo)
    })

  test('on ne personnalise pas le QR code d’un autre', async ({ client, assert }) => {
    const [alice, bob] = [await createUser('alice'), await createUser('bob')]
    const url = await createUrl(alice.id)
    const response = await client
      .put(`/urls/${url.id}/qr`)
      .json({ color: '#5a45ff', background: '#ffffff', logo: null })
      .loginAs(bob)
      .withCsrfToken()

    response.assertStatus(403)
    await url.refresh()
    assert.equal(url.qrColor, '#000000')
  })
})
