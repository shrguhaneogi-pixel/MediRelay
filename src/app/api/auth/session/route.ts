import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  constantTimeEqual,
  getAuthSecret,
  getSessionUser,
  isProductionRuntime,
  SESSION_COOKIE_NAME,
  signSessionCookieValue,
} from '@/lib/auth';

const SessionRequestSchema = z.object({
  role: z.enum(['ops_lead', 'analyst', 'viewer']),
  passcode: z.string().optional(),
});

export async function GET(request: Request): Promise<NextResponse> {
  const user = await getSessionUser(request);
  return NextResponse.json({
    authenticated: Boolean(user),
    user,
    passcodeRequired: Boolean(process.env.DEMO_ACCESS_PASSCODE),
  });
}

export async function POST(request: Request): Promise<NextResponse> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body' },
      { status: 400 }
    );
  }

  const parsed = SessionRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid role payload', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const requiredPasscode = process.env.DEMO_ACCESS_PASSCODE;
  if (
    requiredPasscode &&
    !constantTimeEqual(parsed.data.passcode ?? '', requiredPasscode)
  ) {
    return NextResponse.json(
      { error: 'Invalid demo access passcode' },
      { status: 403 }
    );
  }

  const isProduction = isProductionRuntime();
  const secret = getAuthSecret();
  if (!secret) {
    return NextResponse.json(
      { error: 'AUTH_SECRET is not configured on this server' },
      { status: 503 }
    );
  }

  const isLocalHttp =
    request.url.startsWith('http://localhost') ||
    request.url.startsWith('http://127.0.0.1');

  const cookieValue = await signSessionCookieValue(parsed.data.role, secret);
  const response = NextResponse.json({
    authenticated: true,
    role: parsed.data.role,
  });

  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: cookieValue,
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction && !isLocalHttp,
    path: '/',
    maxAge: 60 * 60 * 24,
  });

  return response;
}

export async function DELETE(): Promise<NextResponse> {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}
