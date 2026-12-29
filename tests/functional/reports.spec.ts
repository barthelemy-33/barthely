import { test } from '@japa/runner'
import type { ApiClient } from '@japa/api-client'
import LinkReport from '#models/link_report'
import Url from '#models/url'
import { createAdmin, createUser, isolateTests } from '#tests/helpers'

test.group('Signalements', (group) => {
  isolateTests(group)

  const createUrl = (shortUrl: string) =>
    Url.create({ shortUrl, originalUrl: 'https://piege.example.com' })
  const report = (client: ApiClient, data: object) =>
    client
      .post('/signaler')
      .json({ link: 'piege', reason: 'scam', ...data })
      .accept('json')
      .withCsrfToken()

  test('signaler, puis bloquer et classer depuis l’administration', async ({ client, assert }) => {
    const admin = await createAdmin()
    const url = await createUrl('piege')
    const sent = await report(client, {
      details: 'Faux site <b>de banque</b>',
      email: 'temoin@example.com',
    })
    sent.assertStatus(201)
    await report(client, { reason: 'virus' })

    const page = await client.get('/admin').loginAs(admin)
    page.assertTextIncludes('Signalé 2 fois')
    page.assertTextIncludes('Arnaque ou faux site')
    page.assertTextIncludes('temoin@example.com')
    assert.notInclude(page.text(), '<b>de banque')
    assert.notInclude(page.text(), 'href="https://piege.example.com')

    await client.post(`/admin/urls/${url.id}/block`).loginAs(admin).withCsrfToken()
    const visit = await client.get('/piege').redirects(0)
    visit.assertStatus(410)
    visit.assertTextIncludes('Ce lien a été désactivé')

    await client.delete(`/admin/urls/${url.id}/reports`).loginAs(admin).withCsrfToken()
    assert.lengthOf(await LinkReport.all(), 0)
    const after = await client.get('/admin').loginAs(admin)
    after.assertTextIncludes('Aucun signalement à traiter')
  })

  test('comprend le lien écrit « {$self} »')
    .with(['piege', 'bart.ly/piege', 'https://bart.ly/piege?qr', ' HTTP://BART.LY/piege '])
    .run(async ({ client, assert }, link) => {
      const url = await createUrl('piege')
      const response = await report(client, { link })
      response.assertStatus(201)
      const saved = await LinkReport.firstOrFail()
      assert.equal(saved.urlId, url.id)
      assert.isNull(saved.email)
    })

  test('refuse {name}')
    .with([
      { name: 'un lien inconnu', data: { link: 'inconnu' }, status: 404 },
      { name: 'un autre site', data: { link: 'https://example.com/piege' }, status: 422 },
      { name: 'un lien sans code', data: { link: 'https://bart.ly/' }, status: 422 },
      { name: 'une adresse cassée', data: { link: 'https://:/piege' }, status: 422 },
      { name: 'une raison inventée', data: { reason: 'rien' }, status: 422 },
      { name: 'un message trop long', data: { details: 'a'.repeat(501) }, status: 422 },
      { name: 'un email faux', data: { email: 'pas-un-email' }, status: 422 },
    ])
    .run(async ({ client, assert }, { data, status }) => {
      await createUrl('piege')
      const response = await report(client, data)
      response.assertStatus(status)
      assert.lengthOf(await LinkReport.all(), 0)
    })

  test('limite le spam à 5 signalements par heure', async ({ client }) => {
    await createUrl('piege')
    for (let i = 0; i < 5; i++) {
      const response = await report(client, {})
      response.assertStatus(201)
    }
    const blocked = await report(client, {})
    blocked.assertStatus(429)
    blocked.assertTextIncludes('Trop de signalements')
  })

  test('seul un administrateur classe un signalement', async ({ client, assert }) => {
    const url = await createUrl('piege')
    await report(client, {})
    const alice = await createUser('alice')
    const response = await client
      .delete(`/admin/urls/${url.id}/reports`)
      .loginAs(alice)
      .withCsrfToken()
    response.assertStatus(403)
    assert.lengthOf(await LinkReport.all(), 1)
  })

  test('supprimer le lien supprime ses signalements', async ({ client, assert }) => {
    const url = await createUrl('piege')
    await report(client, {})
    await url.delete()
    assert.lengthOf(await LinkReport.all(), 0)
  })

  test('la page {$self} s’ouvre avec ou sans compte')
    .with(['/signaler', '/contact', '/conditions', '/confidentialite'])
    .run(async ({ client }, path) => {
      const visitor = await client.get(path)
      visitor.assertStatus(200)
      visitor.assertTextIncludes('href="/confidentialite"')
      const member = await client.get(path).loginAs(await createUser('alice'))
      member.assertStatus(200)
      member.assertTextIncludes('Mon espace')
    })
})
