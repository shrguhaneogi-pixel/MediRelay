import { NextResponse, type NextRequest } from 'next/server';
import { getSessionUser } from '@/lib/auth';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export async function middleware(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  if (
    pathname === '/api/health' ||
    pathname === '/' ||
    (request.method === 'GET' && pathname.startsWith('/scenarios/'))
  ) {
    return NextResponse.next();
  }

  const isAuditRoute = pathname.startsWith('/api/audit');
  const isProtectedApi =
    pathname.startsWith('/api/datasets') ||
    pathname.startsWith('/api/scenarios') ||
    pathname.startsWith('/api/brief') ||
    isAuditRoute;

  if (!isProtectedApi) {
    return NextResponse.next();
  }

  const requiresAuth = isAuditRoute || MUTATING_METHODS.has(request.method);
  if (!requiresAuth) {
    return NextResponse.next();
  }

  const user = await getSessionUser(request);
  if (!user) {
    return NextResponse.json(
      { error: 'Authentication required' },
      { status: 401 }
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/api/datasets/:path*',
    '/api/scenarios/:path*',
    '/api/brief/:path*',
    '/api/audit/:path*',
  ],
};
