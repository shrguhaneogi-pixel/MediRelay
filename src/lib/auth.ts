import { NextResponse } from 'next/server';

export type UserRole = 'ops_lead' | 'analyst' | 'viewer';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export const SESSION_COOKIE_NAME = 'medirelay_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24; // 24 hours

const VALID_ROLES = new Set<UserRole>(['ops_lead', 'analyst', 'viewer']);

export function isValidRole(value: string | undefined | null): value is UserRole {
  return (
    value !== undefined && value !== null && VALID_ROLES.has(value as UserRole)
  );
}

function buildRoleUser(role: UserRole, prefix: string): SessionUser {
  return {
    id: `${prefix}-${role}`,
    email: `${role}@medirelay.local`,
    name:
      role === 'ops_lead'
        ? 'Operations Lead'
        : role === 'analyst'
          ? 'Supply Analyst'
          : 'Viewer',
    role,
  };
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

export function isProductionRuntime(): boolean {
  return (
    process.env.NODE_ENV === 'production' ||
    process.env.VERCEL_ENV === 'production'
  );
}

export function getAuthSecret(): string {
  const configured =
    process.env.AUTH_SECRET?.trim() || process.env.BETTER_AUTH_SECRET?.trim();
  if (configured) {
    return configured;
  }
  return isProductionRuntime() ? '' : 'dev-local-secret';
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i];
    if (byte !== undefined) {
      binary += String.fromCharCode(byte);
    }
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function computeHmacSignature(
  payload: string,
  secret: string
): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuffer = await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(payload)
  );
  return toBase64Url(new Uint8Array(sigBuffer));
}

export async function signSessionCookieValue(
  role: UserRole,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000)
): Promise<string> {
  const exp = nowSeconds + SESSION_TTL_SECONDS;
  const payload = `${role}.${exp}`;
  const sig = await computeHmacSignature(payload, secret);
  return `${payload}.${sig}`;
}

export async function verifySessionCookieValue(
  cookieValue: string,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000)
): Promise<SessionUser | null> {
  if (!secret || !cookieValue) {
    return null;
  }
  const parts = cookieValue.split('.');
  if (parts.length !== 3) {
    return null;
  }
  const [rolePart, expPart, sigPart] = parts;
  if (!isValidRole(rolePart) || !expPart || !sigPart) {
    return null;
  }
  const exp = Number(expPart);
  if (!Number.isFinite(exp) || exp < nowSeconds) {
    return null;
  }
  const expectedSig = await computeHmacSignature(
    `${rolePart}.${expPart}`,
    secret
  );
  if (!constantTimeEqual(sigPart, expectedSig)) {
    return null;
  }
  return buildRoleUser(rolePart, 'session');
}

function parseCookieHeader(
  cookieHeader: string | null | undefined,
  name: string
): string | null {
  if (!cookieHeader) {
    return null;
  }
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) {
      continue;
    }
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return null;
}

export async function getSessionUser(
  request?: Request
): Promise<SessionUser | null> {
  const isProduction = isProductionRuntime();

  const cookieSecret = getAuthSecret();
  const sessionCookie = parseCookieHeader(
    request?.headers.get('cookie'),
    SESSION_COOKIE_NAME
  );
  if (sessionCookie && cookieSecret) {
    const cookieUser = await verifySessionCookieValue(
      sessionCookie,
      cookieSecret
    );
    if (cookieUser) {
      return cookieUser;
    }
  }

  if (!isProduction) {
    const headerRole = request?.headers.get('x-dev-role')?.trim().toLowerCase();
    if (headerRole === 'none' || headerRole === 'unauthenticated') {
      return null;
    }
    if (isValidRole(headerRole)) {
      return buildRoleUser(headerRole, 'dev');
    }

    const envRole = process.env.DEV_MOCK_ROLE?.trim().toLowerCase();
    if (envRole === 'none' || envRole === 'unauthenticated') {
      return null;
    }
    if (isValidRole(envRole)) {
      return buildRoleUser(envRole, 'dev');
    }

    return buildRoleUser('ops_lead', 'dev');
  }

  const authHeader = request?.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const expectedSecret =
      process.env.AUTH_SECRET?.trim() || process.env.BETTER_AUTH_SECRET?.trim();
    if (
      expectedSecret &&
      expectedSecret.length > 0 &&
      constantTimeEqual(token, expectedSecret)
    ) {
      return {
        id: 'service-ops-lead',
        email: 'service@medirelay.local',
        name: 'Service Principal',
        role: 'ops_lead',
      };
    }
  }

  return null;
}

export type RequireRoleResult =
  | { ok: true; user: SessionUser }
  | { ok: false; response: NextResponse };

export async function requireRole(
  allowedRoles: UserRole[],
  request?: Request
): Promise<RequireRoleResult> {
  const user = await getSessionUser(request);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      ),
    };
  }

  if (!allowedRoles.includes(user.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Insufficient permissions', requiredRoles: allowedRoles },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user };
}
