import { test } from '@japa/runner'
import { isReadable, renderQrCode } from '#services/qr_code'

const decode = (dataUrl: string) => Buffer.from(dataUrl.split(',')[1], 'base64').toString()

test.group('QR code', () => {
  test('{color} sur {background} : lisible = {expected}')
    .with([
      { color: '#000000', background: '#ffffff', expected: true },
      { color: '#5a45ff', background: '#FFFFFF', expected: true },
      { color: '#ffff00', background: '#ffffff', expected: false },
      { color: '#ffffff', background: '#000000', expected: false },
      { color: '#333333', background: '#333333', expected: false },
    ])
    .run(({ assert }, { color, background, expected }) => {
      assert.equal(isReadable(color, background), expected)
    })

  test('applique les couleurs et cache le logo absent', ({ assert }) => {
    const svg = decode(
      renderQrCode('https://example.com', { color: '#5a45ff', background: '#eceaff', logo: null })
    )
    assert.include(svg, 'fill="#5a45ff"')
    assert.include(svg, 'fill="#eceaff"')
    assert.include(svg, '<g id="logo" display="none">')
    assert.notInclude(svg, 'href')
  })

  test('place le logo au centre', ({ assert }) => {
    const logo = 'data:image/png;base64,AAAA'
    const svg = decode(
      renderQrCode('https://example.com', { color: '#000000', background: '#ffffff', logo })
    )
    assert.include(svg, `href="${logo}"`)
    assert.notInclude(svg, 'display="none"')
  })
})
