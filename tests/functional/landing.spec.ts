import { test } from '@japa/runner'
import { createUser, isolateTests } from '#tests/helpers'

const WARNING = 'tu ne pourras pas changer sa destination plus tard'

test.group('Accueil', (group) => {
  isolateTests(group)

  test('avertit seulement le visiteur sans compte avant le téléchargement d’un QR code', async ({
    client,
    assert,
  }) => {
    const landing = await client.get('/')
    const html = landing.text()
    assert.include(html, WARNING)
    assert.isBelow(html.indexOf(WARNING), html.indexOf('id="createdDownload"'))

    const home = await client.get('/home').loginAs(await createUser('alice'))
    home.assertStatus(200)
    assert.notInclude(home.text(), WARNING)
  })

  test('annonce la gratuité pendant le lancement', async ({ client }) => {
    const landing = await client.get('/')
    landing.assertTextIncludes('Oui, Barthely est gratuit pendant le lancement.')
  })

  test('prévient que la création demande JavaScript', async ({ client, assert }) => {
    const landing = await client.get('/')
    assert.match(landing.text(), /<noscript>[^]*Active JavaScript[^]*<\/noscript>/)
  })

  test('les icônes sont gardées un jour par le navigateur', async ({ client }) => {
    const icon = await client.get('/favicon.svg')
    icon.assertHeader('cache-control', 'public, max-age=86400')
  })
})
