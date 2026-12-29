import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';

// Middleware untuk memeriksa apakah user sudah login
export async function isAuthenticated(request: Request) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });
  
  if (!session) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }
  
  return session;
}

// Middleware untuk memeriksa apakah user memiliki role tertentu
export async function hasRole(request: Request, allowedRoles: string[]) {
  const session = await isAuthenticated(request);
  
  if (session instanceof NextResponse) {
    return session; // Ini adalah response error
  }
  
  // Periksa apakah user memiliki salah satu role yang diizinkan
  const userRoles = session.user.roles || [];
  const hasPermission = userRoles.some((role: any) => 
    allowedRoles.includes(role.name)
  );
  
  if (!hasPermission) {
    return NextResponse.json(
      { error: 'Forbidden' },
      { status: 403 }
    );
  }
  
  return session;
}

// Middleware untuk admin-only routes
export async function isAdmin(request: Request) {
  return hasRole(request, ['admin']);
}

// Middleware untuk leader routes
export async function isLeader(request: Request) {
  return hasRole(request, ['admin', 'leader']);
}

// Middleware untuk servant/volunteer routes
export async function isServant(request: Request) {
  return hasRole(request, ['admin', 'leader', 'servant']);
}