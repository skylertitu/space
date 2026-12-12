import dns from 'node:dns/promises';
import net from 'node:net';

export class LucyUrlSecurityError extends Error {
  readonly code = 'LUCY_URL_BLOCKED';
  constructor(message: string) {
    super(message);
    this.name = 'LucyUrlSecurityError';
  }
}

const ALWAYS_BLOCKED_HOSTS = new Set([
  'metadata.google.internal',
  'metadata.goog',
  'metadata',
  'instance-data',
  '169.254.169.254',
]);

const LOCAL_HOSTS = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
]);

function isMetadataIp(ip: string): boolean {
  const normalized = ip.toLowerCase().replace(/^::ffff:/, '');
  return normalized === '169.254.169.254' || normalized === 'fd00:ec2::254';
}

function isLoopbackIp(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::1') return true;
  const v4 = normalized.startsWith('::ffff:') ? normalized.slice(7) : normalized;
  if (net.isIPv4(v4)) {
    const first = Number(v4.split('.')[0]);
    return first === 127;
  }
  return false;
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b, c] = parts;

  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8 (RFC1918)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / cloud IMDS)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918)
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true; // IETF / TEST-NET-1
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918)
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 (benchmark)
  if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
  if (a >= 224) return true; // Multicast & reserved (224.0.0.0/4, 240.0.0.0/4)

  return false;
}

function parseIpv4MappedHex(ip: string): string | null {
  // Matches ::ffff:7f00:0001 form
  const match = ip.toLowerCase().match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (!match) return null;
  const hi = parseInt(match[1], 16);
  const lo = parseInt(match[2], 16);
  return `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!clean) return true;

  if (net.isIPv4(clean)) {
    return isPrivateOrReservedIpv4(clean);
  }

  if (net.isIPv6(clean)) {
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('::ffff:')) {
      const dotted = clean.slice(7);
      if (net.isIPv4(dotted)) return isPrivateOrReservedIpv4(dotted);
      const fromHex = parseIpv4MappedHex(clean);
      if (fromHex) return isPrivateOrReservedIpv4(fromHex);
      return true;
    }
    const firstHextet = parseInt(clean.split(':')[0] || '0', 16);
    // Unique local fc00::/7 (fc00-fdff)
    if ((firstHextet & 0xfe00) === 0xfc00) return true;
    // Link-local fe80::/10 (fe80-febf)
    if ((firstHextet & 0xffc0) === 0xfe80) return true;
    // Multicast ff00::/8
    if ((firstHextet & 0xff00) === 0xff00) return true;
    return false;
  }

  return true;
}

export interface SafeLucyUrlOptions {
  /** Solo permite localhost en desarrollo cuando LUCY_ALLOW_LOCALHOST=true y viene del entorno del servidor. */
  allowLocalhostInDev?: boolean;
}

/**
 * Valida una URL destino de Lucy IA para prevenir SSRF hacia redes privadas,
 * localhost o servicios de metadatos cloud (169.254.169.254, metadata.google.internal).
 */
export async function assertSafeLucyUrl(
  rawUrl: string,
  options: SafeLucyUrlOptions = {}
): Promise<URL> {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    throw new LucyUrlSecurityError('La URL de Lucy IA está vacía.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new LucyUrlSecurityError('La URL de Lucy IA no es válida.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new LucyUrlSecurityError('Solo se permiten URLs con protocolo HTTPS o HTTP.');
  }

  if (parsed.username || parsed.password) {
    throw new LucyUrlSecurityError('No se permiten credenciales incrustadas en la URL.');
  }

  const isProd = process.env.NODE_ENV === 'production';
  const allowLocalhost =
    !isProd &&
    Boolean(options.allowLocalhostInDev) &&
    (process.env.LUCY_ALLOW_LOCALHOST || '').toLowerCase() === 'true';

  if (isProd && parsed.protocol !== 'https:') {
    throw new LucyUrlSecurityError('En producción, la URL de Lucy IA debe usar HTTPS.');
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!hostname) {
    throw new LucyUrlSecurityError('La URL de Lucy IA debe incluir un host válido.');
  }

  if (
    ALWAYS_BLOCKED_HOSTS.has(hostname) ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.local')
  ) {
    throw new LucyUrlSecurityError('Host interno o de metadatos no permitido por seguridad.');
  }

  const isLocalHostName = LOCAL_HOSTS.has(hostname) || hostname.endsWith('.localhost');
  if (isLocalHostName && !allowLocalhost) {
    throw new LucyUrlSecurityError('No se permiten direcciones locales (localhost) como endpoint de Lucy IA.');
  }

  // Literal IP check
  if (net.isIP(hostname)) {
    if (isMetadataIp(hostname)) {
      throw new LucyUrlSecurityError('Dirección de metadatos cloud bloqueada por seguridad.');
    }
    if (isLoopbackIp(hostname) && allowLocalhost) {
      return parsed;
    }
    if (isPrivateOrReservedIp(hostname)) {
      throw new LucyUrlSecurityError('No se permiten direcciones IP privadas o internas.');
    }
    return parsed;
  }

  // DNS resolution check (prevents DNS rebinding / domains pointing to private IPs)
  if (isLocalHostName && allowLocalhost) {
    return parsed;
  }

  try {
    const resolved = await dns.lookup(hostname, { all: true });
    if (!resolved || resolved.length === 0) {
      throw new LucyUrlSecurityError('No se pudo resolver el dominio de Lucy IA.');
    }
    for (const record of resolved) {
      if (isMetadataIp(record.address)) {
        throw new LucyUrlSecurityError('El dominio apunta a una dirección de metadatos bloqueada.');
      }
      if (isLoopbackIp(record.address) && allowLocalhost) {
        continue;
      }
      if (isPrivateOrReservedIp(record.address)) {
        throw new LucyUrlSecurityError('El dominio resuelve a una IP privada o interna no permitida.');
      }
    }
  } catch (err) {
    if (err instanceof LucyUrlSecurityError) throw err;
    throw new LucyUrlSecurityError('No se pudo verificar el dominio de Lucy IA.');
  }

  return parsed;
}
