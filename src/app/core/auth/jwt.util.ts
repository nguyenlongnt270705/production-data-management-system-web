interface JwtPayload {
  exp?: number;
  sub?: string;
  sid?: string;
}

export function readJwtPayload(token: string): JwtPayload | null {
  const parts = token.split('.');
  if (parts.length < 2) {
    return null;
  }
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    return JSON.parse(atob(padded)) as JwtPayload;
  } catch {
    return null;
  }
}

export function isJwtExpired(token: string, skewSeconds = 10): boolean {
  const exp = readJwtPayload(token)?.exp;
  if (typeof exp !== 'number') {
    return true;
  }
  return Date.now() / 1000 >= exp - skewSeconds;
}
