import { createServer, type IncomingHttpHeaders } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import type User from '#models/user'
import Webhook from '#models/webhook'
import { deliver, pendingDeliveries, postJson, signWebhook } from '#services/webhooks'
import { createUser, isolateTests } from '#tests/helpers'

// Faux programme qui reçoit les webhooks. « statuses » : ses réponses, l'une après l'autre
const startReceiver = async (statuses: number[] = []) => {
  const received: { headers: IncomingHttpHeaders; body: string }[] = []
  const server = createServer(async (request, response) => {
    let body = ''
    for await (const chunk of request) body += chunk
    received.push({ headers: request.headers, body })
    response.writeHead(statuses.shift() ?? 200, { location: '/ailleurs' }).end()
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  const close = () => {
    server.close()
  }
  return { received, url: `http://127.0.0.1:${port}/webhook`, port, close }
}

const SECRET = 'whsec_test'
const createWebhook = (user: User, url: string) =>
  Webhook.create({ userId: user.id, url, secret: SECRET })

test.group('Webhooks', (group) => {
  isolateTests(group)

  test('prévient quand un lien est créé, modifié puis supprimé', async ({
    client,
    assert,
    cleanup,
  }) => {
    const receiver = await startReceiver()
    cleanup(receiver.close)
    const [alice, bob] = [await createUser('alice'), await createUser('bob')]
    await createWebhook(alice, receiver.url)

    const create = (user: User, shortUrl: string) =>
      client
        .post('/urls')
        .json({ originalUrl: 'https://example.com', shortUrl })
        .loginAs(user)
        .withCsrfToken()
    await create(bob, 'bob1')
    await create(alice, 'soldes')
    await Promise.all(pendingDeliveries)
    const { id } = await db.from('urls').where('short_url', 'soldes').firstOrFail()
    await client.put(`/urls/${id}`).json({ password: 'sesame' }).loginAs(alice).withCsrfToken()
    await Promise.all(pendingDeliveries)
    await client.delete(`/urls/${id}`).loginAs(alice).withCsrfToken()
    await Promise.all(pendingDeliveries)

    const messages = receiver.received.map(({ body }) => JSON.parse(body))
    assert.deepEqual(
      messages.map(({ event }) => event),
      ['link.created', 'link.updated', 'link.deleted']
    )
    assert.containsSubset(messages[1].data, { id, shortCode: 'soldes', isProtected: true })
    assert.notInclude(receiver.received[1].body, 'scrypt')

    const { headers, body } = receiver.received[0]
    const signature = signWebhook(SECRET, String(headers['x-barthely-timestamp']), body)
    assert.equal(headers['x-barthely-signature'], signature)
  })

  test('réessaie avec le même identifiant, et note le résultat', async ({ assert, cleanup }) => {
    const receiver = await startReceiver([500, 302, 200])
    cleanup(receiver.close)
    const webhook = await createWebhook(await createUser('alice'), receiver.url)

    const delivery = await deliver(webhook, 'ping', {}, [1, 1])
    assert.isTrue(delivery.ok)
    assert.lengthOf(receiver.received, 3)
    const ids = receiver.received.map(({ body }) => JSON.parse(body).id)
    assert.equal(new Set(ids).size, 1)
    await webhook.refresh()
    assert.equal(webhook.lastResult, 'Réponse 200')
    assert.isNotNull(webhook.lastSentAt)
  })

  test('n’appelle jamais une adresse interne en production', async ({ assert, cleanup }) => {
    const receiver = await startReceiver()
    cleanup(receiver.close)
    for (const host of ['127.0.0.1', 'localhost', '[::1]', '2130706433']) {
      const delivery = await postJson(`http://${host}:${receiver.port}/`, '{}', {}, true)
      assert.isFalse(delivery.ok)
    }
    assert.lengthOf(receiver.received, 0)
  })

  test('chiffre le secret et ne le montre qu’une fois', async ({ client, assert }) => {
    const alice = await createUser('alice')
    const response = await client
      .post('/webhooks')
      .json({ url: 'https://example.com/webhook' })
      .loginAs(alice)
      .withCsrfToken()
    response.assertStatus(201)
    const { secret } = response.body()
    const row = await db.from('webhooks').firstOrFail()
    assert.notInclude(row.secret, secret)
    const webhook = await Webhook.firstOrFail()
    assert.equal(webhook.secret, secret)
    const page = await client.get('/profile').loginAs(alice)
    page.assertTextIncludes('https://example.com/webhook')
    assert.notInclude(page.text(), secret)
  })

  test('limite à 3 webhooks et refuse une adresse invalide', async ({ client }) => {
    const alice = await createUser('alice')
    const create = (url: string) =>
      client.post('/webhooks').json({ url }).accept('json').loginAs(alice).withCsrfToken()

    const invalid = await create('ftp://example.com')
    invalid.assertStatus(422)
    for (let i = 0; i < 3; i++) {
      await createWebhook(alice, 'https://example.com')
    }
    const refused = await create('https://example.com')
    refused.assertStatus(422)
  })

  test('on ne teste et ne supprime que ses propres webhooks', async ({
    client,
    assert,
    cleanup,
  }) => {
    const receiver = await startReceiver([404])
    cleanup(receiver.close)
    const [alice, bob] = [await createUser('alice'), await createUser('bob')]
    const { id } = await createWebhook(alice, receiver.url)
    const run = (user: User) => [
      client.post(`/webhooks/${id}/test`).loginAs(user).withCsrfToken(),
      client.delete(`/webhooks/${id}`).loginAs(user).withCsrfToken(),
    ]

    for (const request of run(bob)) {
      const response = await request
      response.assertStatus(404)
    }
    assert.lengthOf(receiver.received, 0)

    const [tryIt, remove] = run(alice)
    const tried = await tryIt
    tried.assertBody({ ok: false, message: 'Réponse 404' })
    const removed = await remove
    removed.assertStatus(200)
    assert.lengthOf(await Webhook.all(), 0)
  })
})
