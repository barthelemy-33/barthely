import { test } from '@japa/runner'
import { generateShortCode } from '../../app/utils/short_code.js'

test.group('generateShortCode', () => {
  test('respecte la longueur et n’utilise que des lettres et des chiffres', ({ assert }) => {
    assert.match(generateShortCode(6), /^[A-Za-z0-9]{6}$/)
    assert.lengthOf(generateShortCode(12), 12)
  })
})
