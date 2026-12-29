import { NextResponse } from 'next/server';
import { db } from '@/db';
import { prayerRequest, prayerUpdate } from '@/db/schema/prayer';
import { user } from '@/db/schema/auth';
import { eq, and, sql, desc, asc, count } from 'drizzle-orm';
import { isAuthenticated, isAdmin } from '@/lib/middleware';

// GET /api/prayer/[prayerId]/updates - Mendapatkan prayer updates dengan filter dan pagination
export async function GET(request: Request, { params }: { params: { prayerId: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { prayerId } = params;
    const url = new URL(request.url);
    
    // Parameter filter
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = parseInt(url.searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;
    
    const isPrivate = url.searchParams.get('isPrivate');
    const userId = url.searchParams.get('userId');
    const sortBy = url.searchParams.get('sortBy') || 'createdAt';
    const sortOrder = url.searchParams.get('sortOrder') || 'desc';
    
    // Bangun kondisi where
    const conditions = [eq(prayerUpdate.prayerRequestId, prayerId)];
    
    // Dapatkan prayer request untuk memeriksa akses
    const prayers = await db.select().from(prayerRequest).where(eq(prayerRequest.id, prayerId));
    
    if (prayers.length === 0) {
      return NextResponse.json(
        { error: 'Prayer request not found' },
        { status: 404 }
      );
    }
    
    const prayer = prayers[0];
    
    // Periksa akses: admin bisa lihat semua, user lain hanya bisa lihat update dari public prayers atau prayers milik sendiri
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isOwner = prayer.userId === authResult.user.id;
    const isPublic = prayer.isPublic;
    
    if (!isAdminUser && !isOwner && !isPublic) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Untuk user biasa yang bukan owner, hanya tampilkan update yang tidak private
    if (!isAdminUser && !isOwner) {
      conditions.push(eq(prayerUpdate.isPrivate, false));
    }
    
    if (isPrivate !== null) {
      conditions.push(eq(prayerUpdate.isPrivate, isPrivate === 'true'));
    }
    
    if (userId) {
      conditions.push(eq(prayerUpdate.userId, userId));
    }
    
    // Bangun query dengan filter
    let query = db.select({
      update: prayerUpdate,
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(prayerUpdate)
    .innerJoin(user, eq(prayerUpdate.userId, user.id))
    .where(and(...conditions));
    
    // Tambahkan sorting
    if (sortBy && sortOrder) {
      const sortColumn = prayerUpdate[sortBy as keyof typeof prayerUpdate];
      if (sortColumn) {
        query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));
      }
    } else {
      query = query.orderBy(desc(prayerUpdate.createdAt));
    }
    
    // Tambahkan pagination
    const updates = await query.limit(limit).offset(offset);
    
    // Hitung total updates yang sesuai filter
    let countQuery = db.select({ count: count() })
      .from(prayerUpdate)
      .innerJoin(user, eq(prayerUpdate.userId, user.id))
      .where(and(...conditions));
      
    const totalCountResult = await countQuery;
    const totalCount = Number(totalCountResult[0].count);
    
    return NextResponse.json({
      updates: updates.map(u => ({
        ...u.update,
        user: u.user
      })),
      pagination: {
        page,
        limit,
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching prayer updates:', error);
    return NextResponse.json(
      { error: 'Failed to fetch prayer updates' },
      { status: 500 }
    );
  }
}

// POST /api/prayer/[prayerId]/updates - Membuat prayer update baru
export async function POST(request: Request, { params }: { params: { prayerId: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { prayerId } = params;
    const body = await request.json();
    const { update: updateText, isPrivate } = body;
    
    // Dapatkan prayer request untuk memeriksa akses
    const prayers = await db.select().from(prayerRequest).where(eq(prayerRequest.id, prayerId));
    
    if (prayers.length === 0) {
      return NextResponse.json(
        { error: 'Prayer request not found' },
        { status: 404 }
      );
    }
    
    const prayer = prayers[0];
    
    // Periksa akses: hanya owner dan admin yang bisa membuat update
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isOwner = prayer.userId === authResult.user.id;
    
    if (!isAdminUser && !isOwner) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Buat prayer update baru
    const newUpdate = await db.insert(prayerUpdate).values({
      prayerRequestId: prayerId,
      userId: authResult.user.id,
      update: updateText,
      isPrivate: isPrivate || false
    }).returning();
    
    return NextResponse.json(newUpdate[0], { status: 201 });
  } catch (error) {
    console.error('Error creating prayer update:', error);
    return NextResponse.json(
      { error: 'Failed to create prayer update' },
      { status: 500 }
    );
  }
}

// GET /api/prayer/[prayerId]/updates/[id] - Mendapatkan prayer update berdasarkan ID
export async function GET_BY_ID(request: Request, { params }: { params: { prayerId: string, id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { prayerId, id } = params;
    
    // Dapatkan prayer update dengan user info
    const updates = await db.select({
      update: prayerUpdate,
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(prayerUpdate)
    .innerJoin(user, eq(prayerUpdate.userId, user.id))
    .where(
      and(
        eq(prayerUpdate.prayerRequestId, prayerId),
        eq(prayerUpdate.id, id)
      )
    );
    
    if (updates.length === 0) {
      return NextResponse.json(
        { error: 'Prayer update not found' },
        { status: 404 }
      );
    }
    
    const update = updates[0];
    
    // Dapatkan prayer request untuk memeriksa akses
    const prayers = await db.select().from(prayerRequest).where(eq(prayerRequest.id, prayerId));
    
    if (prayers.length === 0) {
      return NextResponse.json(
        { error: 'Prayer request not found' },
        { status: 404 }
      );
    }
    
    const prayer = prayers[0];
    
    // Periksa akses: admin bisa lihat semua, user lain hanya bisa lihat update dari public prayers atau prayers milik sendiri
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isOwner = prayer.userId === authResult.user.id;
    const isPublic = prayer.isPublic;
    const isUpdatePrivate = update.update.isPrivate;
    
    if (!isAdminUser && !isOwner && (!isPublic || isUpdatePrivate)) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    return NextResponse.json({
      ...update.update,
      user: update.user
    });
  } catch (error) {
    console.error('Error fetching prayer update:', error);
    return NextResponse.json(
      { error: 'Failed to fetch prayer update' },
      { status: 500 }
    );
  }
}

// PUT /api/prayer/[prayerId]/updates/[id] - Memperbarui prayer update berdasarkan ID
export async function PUT(request: Request, { params }: { params: { prayerId: string, id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { prayerId, id } = params;
    const body = await request.json();
    
    // Dapatkan prayer update yang ada
    const existingUpdates = await db.select().from(prayerUpdate).where(eq(prayerUpdate.id, id));
    
    if (existingUpdates.length === 0) {
      return NextResponse.json(
        { error: 'Prayer update not found' },
        { status: 404 }
      );
    }
    
    const existingUpdate = existingUpdates[0];
    
    // Periksa apakah user adalah pemilik atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isOwner = existingUpdate.userId === authResult.user.id;
    
    if (!isAdminUser && !isOwner) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Jangan izinkan perubahan prayerRequestId atau userId
    const { prayerRequestId, userId, ...updateData } = body;
    
    const updatedUpdate = await db.update(prayerUpdate)
      .set(updateData)
      .where(eq(prayerUpdate.id, id))
      .returning();
    
    return NextResponse.json(updatedUpdate[0]);
  } catch (error) {
    console.error('Error updating prayer update:', error);
    return NextResponse.json(
      { error: 'Failed to update prayer update' },
      { status: 500 }
    );
  }
}

// DELETE /api/prayer/[prayerId]/updates/[id] - Menghapus prayer update berdasarkan ID
export async function DELETE(request: Request, { params }: { params: { prayerId: string, id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { prayerId, id } = params;
    
    // Dapatkan prayer update yang ada
    const existingUpdates = await db.select().from(prayerUpdate).where(eq(prayerUpdate.id, id));
    
    if (existingUpdates.length === 0) {
      return NextResponse.json(
        { error: 'Prayer update not found' },
        { status: 404 }
      );
    }
    
    const existingUpdate = existingUpdates[0];
    
    // Periksa apakah user adalah pemilik atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isOwner = existingUpdate.userId === authResult.user.id;
    
    if (!isAdminUser && !isOwner) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Hapus prayer update
    const deletedUpdate = await db.delete(prayerUpdate).where(eq(prayerUpdate.id, id)).returning();
    
    return NextResponse.json({ message: 'Prayer update deleted successfully' });
  } catch (error) {
    console.error('Error deleting prayer update:', error);
    return NextResponse.json(
      { error: 'Failed to delete prayer update' },
      { status: 500 }
    );
  }
}