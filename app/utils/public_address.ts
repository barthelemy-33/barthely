import { lookup as dnsLookup, type LookupAddress } from 'node:dns'
import { BlockList, isIP, type LookupFunction } from 'node:net'

const blocked = new BlockList()
for (const [address, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16], // dont les informations secrètes des hébergeurs
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
] as const) {
  blocked.addSubnet(address, prefix, 'ipv4')
}
for (const [address, prefix] of [
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16], // peut cacher une adresse IPv4 interne
] as const) {
  blocked.addSubnet(address, prefix, 'ipv6')
}
// Les adresses IPv6 publiques sont toutes dans ce bloc
const publicIpv6 = new BlockList()
publicIpv6.addSubnet('2000::', 3, 'ipv6')

// Vrai si l'adresse IP est sur Internet, et non dans un réseau interne
export const isPublicAddress = (ip: string): boolean => {
  if (isIP(ip) === 4) {
    return !blocked.check(ip, 'ipv4')
  }
  return isIP(ip) === 6 && publicIpv6.check(ip, 'ipv6') && !blocked.check(ip, 'ipv6')
}

// Résolution DNS qui refuse les adresses internes. Le contrôle se fait sur l'adresse
// réellement utilisée : un nom de domaine ne peut pas en changer entre-temps.
export const publicLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (error, found) => {
    const addresses = (found ?? []) as LookupAddress[]
    if (error) {
      return callback(error, '', 0)
    }
    if (addresses.length === 0 || !addresses.every(({ address }) => isPublicAddress(address))) {
      return callback(new Error('Adresse interne refusée'), '', 0)
    }
    if (options.all) {
      return callback(null, addresses)
    }
    return callback(null, addresses[0].address, addresses[0].family)
  })
}
