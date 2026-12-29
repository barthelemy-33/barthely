import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import Url from '#models/url'
import { getClickStats } from '#services/click_stats'
import { createUser, isolateTests } from '#tests/helpers'

const day = (days: number) => DateTime.now().setZone('Africa/Kinshasa').plus({ days }).toISODate()!

const totalOf = async (url: Url) => {
  const stats = await getClickStats([url.id])
  return stats.get(url.id)!.total
}

test.group('Date de fin', (group) => {
  isolateTests(group)

  test('{name}')
    .with([
      { name: 'marche avant la date', expiresOn: day(1), status: 302 },
      { name: 'marche encore le dernier jour', expiresOn: day(0), status: 302 },
      { name: 'expire le lendemain', expiresOn: day(-1), status: 410 },
      { name: 'n’expire jamais sans date', expiresOn: null, status: 302 },
    ])
    .run(async ({ client, assert }, { expiresOn, status }) => {
      const alice = await createUser('alice')
      const url = await Url.create({
        shortUrl: 'promo',
        originalUrl: 'https://example.com/secret',
        userId: alice.id,
      })
      const update = await client
        .put(`/urls/${url.id}`)
        .json({ expiresOn })
        .loginAs(alice)
        .withCsrfToken()
      update.assertStatus(200)

      const visit = await client.get('/promo').redirects(0)
      visit.assertStatus(status)
      assert.equal(await totalOf(url), status === 302 ? 1 : 0)
      if (status === 410) {
        visit.assertTextIncludes('Ce lien a expiré')
        assert.notInclude(visit.text(), 'example.com/secret')
      }
    })

  test('repousser ou retirer la date réactive le lien', async ({ client, assert }) => {
    const alice = await createUser('alice')
    const url = await Url.create({
      shortUrl: 'promo',
      originalUrl: 'https://example.com',
      userId: alice.id,
      expiresOn: DateTime.fromISO(day(-3)),
    })
    const save = (data: object) =>
      client.put(`/urls/${url.id}`).json(data).accept('json').loginAs(alice).withCsrfToken()

    // Changer autre chose garde la date
    await save({ originalUrl: 'https://example.org' })
    await url.refresh()
    assert.equal(url.expiresOn?.toISODate(), day(-3))

    const invalid = await save({ expiresOn: '2026-02-31x' })
    invalid.assertStatus(422)

    // Un champ vidé dans le formulaire
    await save({ expiresOn: '' })
    await url.refresh()
    assert.isNull(url.expiresOn)
    const visit = await client.get('/promo').redirects(0)
    visit.assertStatus(302)
  })
})
