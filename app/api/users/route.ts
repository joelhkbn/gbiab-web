import { NextResponse } from 'next/server';
import { db } from '@/db';
import { user } from '@/db/schema/auth';
import { userRole, role } from '@/db/schema/roles';
import { eq, sql } from 'drizzle-orm';
import { isAdmin } from '@/lib/middleware';

// GET /api/users - Mendapatkan semua pengguna dengan role mereka
export async function GET(request: Request) {
  try {
    // Cek autentikasi dan role admin
    const authResult = await isAdmin(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    // Dapatkan parameter query untuk pagination
    const url = new URL(request.url);
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = parseInt(url.searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;
    
    // Dapatkan daftar pengguna dengan pagination
    const users = await db.select().from(user).limit(limit).offset(offset);
    
    // Dapatkan role untuk setiap pengguna
    const usersWithRoles = await Promise.all(
      users.map(async (u) => {
        const userRoles = await db.select({
          roleId: userRole.roleId,
          roleName: role.name,
          roleDescription: role.description
        })
        .from(userRole)
        .innerJoin(role, eq(userRole.roleId, role.id))
        .where(eq(userRole.userId, u.id));
        
        return {
          ...u,
          roles: userRoles.map(ur => ({
            id: ur.roleId,
            name: ur.roleName,
            description: ur.roleDescription
          }))
        };
      })
    );
    
    // Hitung total pengguna
    const totalCountResult = await db.select({ count: sql<number>`count(*)` }).from(user);
    const totalCount = Number(totalCountResult[0].count);
    
    return NextResponse.json({
      users: usersWithRoles,
      pagination: {
        page,
        limit,
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    return NextResponse.json(
      { error: 'Failed to fetch users' },
      { status: 500 }
    );
  }
}