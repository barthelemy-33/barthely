import { test } from '@japa/runner'
import type { ApiClient } from '@japa/api-client'
import Url from '#models/url'
import { getClickStats } from '#services/click_stats'
import { isolateTests } from '#tests/helpers'

// « .localhost » : Vite refuse les autres noms pendant les tests
const OLD = 'ancien.localhost'

test.group('Ancienne adresse du site', (group) => {
  isolateTests(group)

  const visit = (client: ApiClient, path: string, host = OLD) =>
    client.get(path).header('host', host).redirects(0)

  test('un ancien QR code s’ouvre directement et reste compté', async ({ client, assert }) => {
    const url = await Url.create({ shortUrl: 'affiche', originalUrl: 'https://example.com' })
    const response = await visit(client, '/affiche?qr')
    response.assertStatus(302)
    response.assertHeader('location', 'https://example.com')
    const stats = await getClickStats([url.id])
    assert.deepInclude(stats.get(url.id)!, { total: 1, scans: 1 })
  })

  test('une page mène à la même page sur la nouvelle adresse')
    .with([
      { path: '/', location: 'https://bart.ly/' },
      { path: '/login', location: 'https://bart.ly/login' },
      { path: '/reset-password?token=abc', location: 'https://bart.ly/reset-password?token=abc' },
    ])
    .run(async ({ client }, { path, location }) => {
      const response = await visit(client, path)
      response.assertStatus(302)
      response.assertHeader('location', location)
    })

  test('la surveillance et l’API répondent encore', async ({ client }) => {
    const health = await visit(client, '/health')
    health.assertStatus(200)
    const api = await visit(client, '/api/v1/links')
    api.assertStatus(401)
  })

  test('les autres adresses ne sont pas redirigées', async ({ client }) => {
    for (const host of ['autre.localhost', 'localhost:3333']) {
      const response = await visit(client, '/login', host)
      response.assertStatus(200)
    }
  })

  test('refuse un lien vers l’ancienne adresse', async ({ client }) => {
    const response = await client
      .post('/urls')
      .accept('json')
      .json({ originalUrl: `https://${OLD}/affiche` })
      .withCsrfToken()
    response.assertStatus(422)
  })
})
