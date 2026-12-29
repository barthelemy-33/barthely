import { test } from '@japa/runner'
import { readPhone, whatsappUrl } from '../../app/utils/whatsapp.js'

test.group('WhatsApp', () => {
  test('« {$self} » donne 243812345678')
    .with([
      '0812345678',
      '+243812345678',
      '243812345678',
      '081 234 56 78',
      '+243 81 234 5678',
      '243-812-345-678',
      ' (081) 234.56.78 ',
      '00243812345678',
      '+243 0812345678',
      '081\u00A0234\u00A056\u00A078',
    ])
    .run(({ assert }, text) => {
      assert.equal(readPhone(text), '243812345678')
    })

  test('accepte un autre pays : {text}')
    .with([
      { text: '+33 6 12 34 56 78', phone: '33612345678' },
      { text: '+242 06 612 3456', phone: '242066123456' },
      { text: '+1 (202) 555-0123', phone: '12025550123' },
    ])
    .run(({ assert }, { text, phone }) => {
      assert.equal(readPhone(text), phone)
    })

  test('refuse « {$self} »')
    .with([
      '',
      'abc',
      '812345678',
      '081234567',
      '08123456789',
      '24381234567',
      '+2438123456789',
      '+0812345678',
      '33612345678',
      '+1234567',
      '+1234567890123456',
      '++243812345678',
      '0812345678?text=x',
    ])
    .run(({ assert }, text) => {
      assert.isNull(readPhone(text))
    })

  test('garde les accents, les emojis et les retours à la ligne', ({ assert }) => {
    const message = 'Bonjour 👋🏾 !\nJe voudrais 2 pagnes & 1 « été » à 50 % #promo + livraison ?'
    const address = whatsappUrl('243812345678', message)
    assert.isTrue(address.startsWith('https://wa.me/243812345678?text=Bonjour%20'))
    assert.equal(new URL(address).searchParams.get('text'), message)
    assert.lengthOf([...new URL(address).searchParams], 1)
  })

  test('sans message, ouvre seulement la discussion', ({ assert }) => {
    assert.equal(whatsappUrl('243812345678', ' \r\n '), 'https://wa.me/243812345678')
  })

  test('un emoji coupé ne fait rien échouer', ({ assert }) => {
    assert.doesNotThrow(() => whatsappUrl('243812345678', 'a\uD83D'))
  })
})
