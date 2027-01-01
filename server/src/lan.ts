import type { IncomingMessage } from 'node:http';
import { BlockList, isIP } from 'node:net';
import { networkInterfaces, type NetworkInterfaceInfo } from 'node:os';

/** Addresses that are never routed over the internet: loopback, private and link-local. */
const PRIVATE = new BlockList();
PRIVATE.addSubnet('127.0.0.0', 8);
PRIVATE.addSubnet('10.0.0.0', 8);
PRIVATE.addSubnet('172.16.0.0', 12);
PRIVATE.addSubnet('192.168.0.0', 16);
PRIVATE.addSubnet('169.254.0.0', 16);
PRIVATE.addAddress('::1', 'ipv6');
PRIVATE.addSubnet('fc00::', 7, 'ipv6');
PRIVATE.addSubnet('fe80::', 10, 'ipv6');
/** size of a home network in IPv6 (bits) */
const IPV6_LAN = 64;

/** IPv4 without the IPv6 wrapping, link-local without the adapter name. */
const plain = (ip: string) => ip.trim().replace(/^::ffff:(?=\d+\.)/i, '').replace(/%.*$/, '');

/**
 * Is this address in the home network? At home IPv6 devices also have public addresses, so those count
 * if they are in the same network as one of the own adapters.
 */
export function isLan(address: string, adapters: NodeJS.Dict<NetworkInterfaceInfo[]> = networkInterfaces()) {
  const ip = plain(address);
  const version = isIP(ip);
  if (version === 4) return PRIVATE.check(ip);
  if (version !== 6) return false;
  if (PRIVATE.check(ip, 'ipv6')) return true;
  const own = new BlockList();
  for (const list of Object.values(adapters))
    for (const i of list ?? []) if (i.family === 'IPv6' && !i.internal) own.addSubnet(plain(i.address), IPV6_LAN, 'ipv6');
  return own.check(ip, 'ipv6');
}

/**
 * The game is for the home network only. A proxy or tunnel at home would hide a visitor from the internet
 * behind its own address, so every address it reports must be in the home network too. This needs no trust:
 * writing something in there can only lock the sender out.
 */
export function fromLan(req: IncomingMessage) {
  const forwarded = String(req.headers['x-forwarded-for'] ?? '').split(',').filter((x) => x.trim());
  return [req.socket.remoteAddress ?? '', ...forwarded].every((ip) => isLan(ip));
}
