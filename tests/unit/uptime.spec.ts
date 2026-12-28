import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test } from '@japa/runner'
import { fetchUptime } from '#services/uptime'

test.group('Disponibilité', () => {
  test('{name}')
    .with([
      { name: 'lit le pourcentage', status: 200, body: '{"uptime":99.87}', expected: 99.87 },
      { name: 'ignore une clé refusée', status: 401, body: '{}', expected: null },
      { name: 'ignore une réponse illisible', status: 200, body: 'oups', expected: null },
    ])
    .run(async ({ assert, cleanup }, { status, body, expected }) => {
      let received = ''
      const server = createServer((request, response) => {
        received = `${request.headers.authorization} ${request.url}`
        response.writeHead(status, { 'content-type': 'application/json' }).end(body)
      })
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
      cleanup(() => void server.close())
      const { port } = server.address() as AddressInfo

      const uptime = await fetchUptime('cle', 42, `http://127.0.0.1:${port}`)
      assert.equal(uptime, expected)
      assert.match(received, /^Bearer cle \/monitors\/42\/stats\/uptime\?from=\d{4}-/)
    })
})
