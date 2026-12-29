import { NextResponse } from 'next/server';
import { db } from '@/db';
import { profile } from '@/db/schema/profiles';
import { eq } from 'drizzle-orm';
import { isAuthenticated } from '@/lib/middleware';

// GET /api/users/[userId]/profile - Mendapatkan profile user
export async function GET(request: Request, { params }: { params: { userId: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { userId } = params;
    const profiles = await db.select().from(profile).where(eq(profile.userId, userId));
    
    if (profiles.length === 0) {
      return NextResponse.json(
        { error: 'Profile not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json(profiles[0]);
  } catch (error) {
    console.error('Error fetching user profile:', error);
    return NextResponse.json(
      { error: 'Failed to fetch user profile' },
      { status: 500 }
    );
  }
}

// POST /api/users/[userId]/profile - Membuat profile user baru
export async function POST(request: Request, { params }: { params: { userId: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { userId } = params;
    const body = await request.json();
    
    // Cek apakah profile sudah ada
    const existing = await db.select().from(profile).where(eq(profile.userId, userId));
    
    if (existing.length > 0) {
      return NextResponse.json(
        { error: 'Profile already exists' },
        { status: 400 }
      );
    }
    
    // Buat profile baru
    const newProfile = await db.insert(profile).values({
      userId,
      ...body,
    }).returning();
    
    return NextResponse.json(newProfile[0], { status: 201 });
  } catch (error) {
    console.error('Error creating user profile:', error);
    return NextResponse.json(
      { error: 'Failed to create user profile' },
      { status: 500 }
    );
  }
}

// PUT /api/users/[userId]/profile - Memperbarui profile user
export async function PUT(request: Request, { params }: { params: { userId: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { userId } = params;
    const body = await request.json();
    
    // Perbarui profile
    const updatedProfile = await db.update(profile).set(body).where(eq(profile.userId, userId)).returning();
    
    if (updatedProfile.length === 0) {
      return NextResponse.json(
        { error: 'Profile not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json(updatedProfile[0]);
  } catch (error) {
    console.error('Error updating user profile:', error);
    return NextResponse.json(
      { error: 'Failed to update user profile' },
      { status: 500 }
    );
  }
}

// DELETE /api/users/[userId]/profile - Menghapus profile user
export async function DELETE(request: Request, { params }: { params: { userId: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { userId } = params;
    
    // Hapus profile
    const deletedProfile = await db.delete(profile).where(eq(profile.userId, userId)).returning();
    
    if (deletedProfile.length === 0) {
      return NextResponse.json(
        { error: 'Profile not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json({ message: 'Profile deleted successfully' });
  } catch (error) {
    console.error('Error deleting user profile:', error);
    return NextResponse.json(
      { error: 'Failed to delete user profile' },
      { status: 500 }
    );
  }
}