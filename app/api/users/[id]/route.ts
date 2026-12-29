import { NextResponse } from 'next/server';
import { db } from '@/db';
import { user } from '@/db/schema/auth';
import { userRole, role } from '@/db/schema/roles';
import { profile } from '@/db/schema/profiles';
import { eq } from 'drizzle-orm';
import { isAdmin, isAuthenticated } from '@/lib/middleware';

// GET /api/users/[id] - Mendapatkan detail pengguna dengan role dan profile
export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Dapatkan data pengguna
    const users = await db.select().from(user).where(eq(user.id, id));
    
    if (users.length === 0) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }
    
    const userData = users[0];
    
    // Dapatkan role pengguna
    const userRoles = await db.select({
      roleId: userRole.roleId,
      roleName: role.name,
      roleDescription: role.description
    })
    .from(userRole)
    .innerJoin(role, eq(userRole.roleId, role.id))
    .where(eq(userRole.userId, id));
    
    // Dapatkan profile pengguna
    const profiles = await db.select().from(profile).where(eq(profile.userId, id));
    const userProfile = profiles.length > 0 ? profiles[0] : null;
    
    // Gabungkan semua data
    const userWithDetails = {
      ...userData,
      roles: userRoles.map(ur => ({
        id: ur.roleId,
        name: ur.roleName,
        description: ur.roleDescription
      })),
      profile: userProfile
    };
    
    return NextResponse.json(userWithDetails);
  } catch (error) {
    console.error('Error fetching user:', error);
    return NextResponse.json(
      { error: 'Failed to fetch user' },
      { status: 500 }
    );
  }
}

// PUT /api/users/[id] - Memperbarui data pengguna
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi dan role admin
    const authResult = await isAdmin(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    const body = await request.json();
    
    // Pisahkan data profile dari data user
    const { profile: profileData, ...userData } = body;
    
    // Perbarui data user
    const updatedUser = await db.update(user).set(userData).where(eq(user.id, id)).returning();
    
    if (updatedUser.length === 0) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }
    
    // Jika ada data profile, perbarui juga
    if (profileData) {
      const existingProfiles = await db.select().from(profile).where(eq(profile.userId, id));
      
      if (existingProfiles.length > 0) {
        // Update profile yang ada
        await db.update(profile).set(profileData).where(eq(profile.userId, id));
      } else {
        // Buat profile baru
        await db.insert(profile).values({ userId: id, ...profileData });
      }
    }
    
    return NextResponse.json({ 
      ...updatedUser[0],
      profile: profileData
    });
  } catch (error) {
    console.error('Error updating user:', error);
    return NextResponse.json(
      { error: 'Failed to update user' },
      { status: 500 }
    );
  }
}

// DELETE /api/users/[id] - Menghapus pengguna
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi dan role admin
    const authResult = await isAdmin(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Hapus data terkait user terlebih dahulu
    // (Urutan penghapusan penting karena constraint foreign key)
    
    // Hapus userRole
    await db.delete(userRole).where(eq(userRole.userId, id));
    
    // Hapus profile
    await db.delete(profile).where(eq(profile.userId, id));
    
    // Hapus user
    const deletedUser = await db.delete(user).where(eq(user.id, id)).returning();
    
    if (deletedUser.length === 0) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    return NextResponse.json(
      { error: 'Failed to delete user' },
      { status: 500 }
    );
  }
}