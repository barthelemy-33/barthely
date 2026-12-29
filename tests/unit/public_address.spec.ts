import { test } from '@japa/runner'
import { isPublicAddress } from '../../app/utils/public_address.js'

test.group('Adresses publiques', () => {
  test('{$self} est sur Internet')
    .with(['1.1.1.1', '93.184.216.34', '172.32.0.1', '2606:4700:4700::1111'])
    .run(({ assert }, ip) => assert.isTrue(isPublicAddress(ip)))

  test('{$self} est refusée')
    .with([
      '127.0.0.1',
      '0.0.0.0',
      '10.1.2.3',
      '100.64.0.1',
      '169.254.169.254',
      '172.16.0.1',
      '192.168.1.1',
      '255.255.255.255',
      '::1',
      '::',
      '::ffff:127.0.0.1',
      '64:ff9b::7f00:1',
      '2002:7f00:1::',
      'fd00::1',
      'fe80::1',
      'pas-une-ip',
    ])
    .run(({ assert }, ip) => assert.isFalse(isPublicAddress(ip)))
})
