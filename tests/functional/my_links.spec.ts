import { test } from '@japa/runner'
import Url from '#models/url'
import { recordClick } from '#services/click_stats'
import { createUser, isolateTests } from '#tests/helpers'

// Codes courts des liens affichés, dans l'ordre de la page
const codesIn = (html: string) =>
  Array.from(html.matchAll(/data-code="([^"]+)"/g), ([, code]) => code)

const createLinks = (userId: number, codes: string[]) =>
  Url.createMany(
    codes.map((shortUrl) => ({ shortUrl, originalUrl: `https://exemple.com/${shortUrl}`, userId }))
  )

test.group('Recherche dans « Mes liens »', (group) => {
  isolateTests(group)

  test('affiche 10 liens par page', async ({ client, assert }) => {
    const alice = await createUser('alice')
    await createLinks(
      alice.id,
      Array.from({ length: 12 }, (_, index) => `lien-${index + 1}`)
    )
    const first = await client.get('/links').loginAs(alice)
    assert.lengthOf(codesIn(first.text()), 10)
    assert.equal(codesIn(first.text())[0], 'lien-12')
    first.assertTextIncludes('12 liens')
    first.assertTextIncludes('href="/links?page=2"')

    const second = await client.get('/links').qs({ page: 2 }).loginAs(alice)
    assert.deepEqual(codesIn(second.text()), ['lien-2', 'lien-1'])

    // Une page trop grande montre la dernière
    const tooFar = await client.get('/links').qs({ page: 99 }).loginAs(alice)
    assert.deepEqual(codesIn(tooFar.text()), ['lien-2', 'lien-1'])
  })

  test('ne cherche que dans ses propres liens', async ({ client, assert }) => {
    const [alice, bob] = [await createUser('alice'), await createUser('bob')]
    await createLinks(alice.id, ['menu', 'concert'])
    await createLinks(bob.id, ['menu-de-bob'])

    const byCode = await client.get('/links').qs({ q: 'MENU' }).loginAs(alice)
    assert.deepEqual(codesIn(byCode.text()), ['menu'])
    const byAddress = await client.get('/links').qs({ q: 'exemple.com/con' }).loginAs(alice)
    assert.deepEqual(codesIn(byAddress.text()), ['concert'])
    const byEmail = await client.get('/links').qs({ q: 'bob@' }).loginAs(alice)
    assert.isEmpty(codesIn(byEmail.text()))
  })

  test('trie par {tri}')
    .with([
      { tri: 'recent', expected: ['c', 'b', 'a'] },
      { tri: 'ancien', expected: ['a', 'b', 'c'] },
      { tri: 'visites', expected: ['b', 'c', 'a'] },
      { tri: 'toString', expected: ['c', 'b', 'a'] },
    ])
    .run(async ({ client, assert }, { tri, expected }) => {
      const alice = await createUser('alice')
      const [, second] = await createLinks(alice.id, ['a', 'b', 'c'])
      await recordClick(second.id)

      const page = await client.get('/links').qs({ tri }).loginAs(alice)
      assert.deepEqual(codesIn(page.text()), expected)
    })

  test('garde la recherche et le tri d’une page à l’autre', async ({ client }) => {
    const alice = await createUser('alice')
    await createLinks(
      alice.id,
      Array.from({ length: 11 }, (_, index) => `a_b-${index}`)
    )
    const page = await client.get('/links').qs({ q: 'a_b', tri: 'ancien' }).loginAs(alice)
    page.assertTextIncludes('q=a_b&amp;tri=ancien&amp;page=2')
  })

  test('ne mélange jamais les liens et les QR codes', async ({ client, assert }) => {
    const alice = await createUser('alice')
    await createLinks(alice.id, ['lien'])
    await Url.create({
      shortUrl: 'code',
      originalUrl: 'https://exemple.com',
      userId: alice.id,
      isQr: true,
    })
    const links = await client.get('/links').loginAs(alice)
    assert.deepEqual(codesIn(links.text()), ['lien'])
    assert.notInclude(links.text(), 'data:image/svg+xml')
    const qrCodes = await client.get('/qr-codes').loginAs(alice)
    assert.deepEqual(codesIn(qrCodes.text()), ['code'])
    qrCodes.assertTextIncludes('data:image/svg+xml')
  })

  test('la page d’accueil du compte résume ses liens', async ({ client }) => {
    const alice = await createUser('alice')
    await createLinks(alice.id, ['lien'])
    const home = await client.get('/home').loginAs(alice)
    home.assertTextIncludes('Bonjour Test')
    home.assertTextIncludes('https://exemple.com/lien')

    const landing = await client.get('/').loginAs(alice).redirects(0)
    landing.assertHeader('location', '/home')
    const old = await client.get('/goToUrl').loginAs(alice).redirects(0)
    old.assertHeader('location', '/links')
  })

  test('cache la recherche tant qu’il n’y a aucun lien', async ({ client, assert }) => {
    const alice = await createUser('alice')
    const empty = await client.get('/links').loginAs(alice)
    assert.notInclude(empty.text(), 'searchForm')
    empty.assertTextIncludes('Raccourcis ton premier lien')

    const notFound = await client.get('/links').qs({ q: '<b>zzz' }).loginAs(alice)
    notFound.assertTextIncludes('Aucun lien trouvé')
    notFound.assertTextIncludes('&lt;b&gt;zzz')
    assert.notInclude(notFound.text(), '<b>zzz')
  })
})
