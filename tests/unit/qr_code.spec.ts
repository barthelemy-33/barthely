import { test } from '@japa/runner'
import { renderQrCode } from '#services/qr_code'
import {
  DEFAULT_STYLE,
  isReadable,
  isStyleReadable,
  PATTERNS,
  type QrStyle,
} from '../../app/utils/qr_svg.js'

const render = (style: Partial<QrStyle>) => {
  const dataUrl = renderQrCode('https://example.com', { ...DEFAULT_STYLE, ...style })
  return Buffer.from(dataUrl.split(',')[1], 'base64').toString()
}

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

  test('la couleur du cadre ne compte que s’il y a un cadre', ({ assert }) => {
    const style = { ...DEFAULT_STYLE, frameColor: '#ffff00' }
    assert.isTrue(isStyleReadable(style))
    assert.isFalse(isStyleReadable({ ...style, frame: 'border' }))
  })

  test('applique les couleurs, sans logo', ({ assert }) => {
    const svg = render({ color: '#5a45ff', background: '#eceaff', cornerColor: '#15803d' })
    assert.include(svg, 'fill="#5a45ff"')
    assert.include(svg, 'fill="#eceaff"')
    assert.lengthOf(svg.match(/fill="#15803d"/g)!, 3)
    assert.notInclude(svg, '<image')
  })

  test('place le logo au centre', ({ assert }) => {
    const logo = 'data:image/png;base64,AAAA'
    assert.include(render({ logo }), `href="${logo}"`)
  })

  test('chaque motif a son dessin', ({ assert }) => {
    const drawings = PATTERNS.map((pattern) => render({ pattern }))
    assert.equal(new Set(drawings).size, PATTERNS.length)
    for (const svg of drawings) {
      assert.notMatch(svg, /NaN|undefined/)
    }
  })

  test('le texte du cadre ne peut pas casser le SVG', ({ assert }) => {
    const svg = render({ frame: 'label', frameText: '</text><a>&"\u0000' })
    assert.include(svg, '&lt;/text&gt;&lt;a&gt;&amp;&quot;</text>')
    assert.include(render({ frame: 'below' }), 'SCANNE-MOI')
    assert.notInclude(render({ frame: 'border' }), '<text')
  })
})
