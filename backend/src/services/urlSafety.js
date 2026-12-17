const net = require('net');
const dns = require('dns').promises;
const { HttpError } = require('./httpError');

function ipv4Private(ip) {
  const [a, b] = ip.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
}

function isPrivateIp(ip) {
  const v = net.isIP(ip);
  if (v === 4) return ipv4Private(ip);
  if (v === 6) {
    const low = ip.toLowerCase();
    if (low === '::1' || low === '::') return true;
    if (low.startsWith('fc') || low.startsWith('fd') || low.startsWith('fe8') || low.startsWith('fe9') || low.startsWith('fea') || low.startsWith('feb')) return true;
    const mapped = low.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return ipv4Private(mapped[1]);
    return false;
  }
  return true; // not an IP => treat as unsafe
}

async function assertPublicHost(hostname, lookup = dns.lookup) {
  let addrs;
  try {
    addrs = await lookup(hostname, { all: true });
  } catch (e) {
    throw new HttpError(502, `Could not resolve ${hostname}.`);
  }
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw new HttpError(400, 'Refusing to contact a private or internal address.');
}

module.exports = { isPrivateIp, assertPublicHost };
