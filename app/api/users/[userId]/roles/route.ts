import { NextResponse } from 'next/server';
import { db } from '@/db';
import { userRole, role } from '@/db/schema/roles';
import { eq, and } from 'drizzle-orm';
import { isAuthenticated, isAdmin } from '@/lib/middleware';

// GET /api/users/[userId]/roles - Mendapatkan semua role untuk user tertentu
export async function GET(request: Request, { params }: { params: { userId: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { userId } = params;
    const userRoles = await db.select().from(userRole).where(eq(userRole.userId, userId));
    
    // Dapatkan detail role
    const rolesWithDetails = await Promise.all(
      userRoles.map(async (ur) => {
        const roleDetails = await db.select().from(role).where(eq(role.id, ur.roleId));
        return {
          ...ur,
          role: roleDetails[0],
        };
      })
    );
    
    return NextResponse.json(rolesWithDetails);
  } catch (error) {
    console.error('Error fetching user roles:', error);
    return NextResponse.json(
      { error: 'Failed to fetch user roles' },
      { status: 500 }
    );
  }
}

// POST /api/users/[userId]/roles - Menambahkan role ke user
export async function POST(request: Request, { params }: { params: { userId: string } }) {
  try {
    // Cek autentikasi dan role admin
    const authResult = await isAdmin(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { userId } = params;
    const body = await request.json();
    const { roleId } = body;
    
    // Cek apakah user sudah memiliki role ini
    const existing = await db.select().from(userRole).where(
      and(eq(userRole.userId, userId), eq(userRole.roleId, roleId))
    );
    
    if (existing.length > 0) {
      return NextResponse.json(
        { error: 'User already has this role' },
        { status: 400 }
      );
    }
    
    // Tambahkan role ke user
    const newUserRole = await db.insert(userRole).values({
      userId,
      roleId,
    }).returning();
    
    return NextResponse.json(newUserRole[0], { status: 201 });
  } catch (error) {
    console.error('Error adding role to user:', error);
    return NextResponse.json(
      { error: 'Failed to add role to user' },
      { status: 500 }
    );
  }
}

// DELETE /api/users/[userId]/roles/[roleId] - Menghapus role dari user
export async function DELETE(request: Request, { params }: { params: { userId: string, roleId: string } }) {
  try {
    // Cek autentikasi dan role admin
    const authResult = await isAdmin(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { userId, roleId } = params;
    
    // Hapus role dari user
    const deletedUserRole = await db.delete(userRole).where(
      and(eq(userRole.userId, userId), eq(userRole.roleId, roleId))
    ).returning();
    
    if (deletedUserRole.length === 0) {
      return NextResponse.json(
        { error: 'User role not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json({ message: 'Role removed from user successfully' });
  } catch (error) {
    console.error('Error removing role from user:', error);
    return NextResponse.json(
      { error: 'Failed to remove role from user' },
      { status: 500 }
    );
  }
}