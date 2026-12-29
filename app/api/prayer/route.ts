import { NextResponse } from 'next/server';
import { db } from '@/db';
import { prayerRequest, prayerUpdate } from '@/db/schema/prayer';
import { user } from '@/db/schema/auth';
import { eq, and, sql, desc, asc, count } from 'drizzle-orm';
import { isAuthenticated, isAdmin } from '@/lib/middleware';

// GET /api/prayer - Mendapatkan prayer requests dengan filter dan pagination
export async function GET(request: Request) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const url = new URL(request.url);
    
    // Parameter filter
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = parseInt(url.searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;
    
    const isPublic = url.searchParams.get('isPublic');
    const isAnswered = url.searchParams.get('isAnswered');
    const userId = url.searchParams.get('userId');
    const search = url.searchParams.get('search');
    const sortBy = url.searchParams.get('sortBy') || 'createdAt';
    const sortOrder = url.searchParams.get('sortOrder') || 'desc';
    
    // Bangun kondisi where
    const conditions = [];
    
    // Untuk user biasa, hanya tampilkan public prayers dan prayers milik mereka sendiri
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    
    if (!isAdminUser) {
      conditions.push(
        and(
          eq(prayerRequest.userId, authResult.user.id),
          eq(prayerRequest.isPublic, true)
        )
      );
    }
    
    if (isPublic !== null) {
      conditions.push(eq(prayerRequest.isPublic, isPublic === 'true'));
    }
    
    if (isAnswered !== null) {
      conditions.push(eq(prayerRequest.isAnswered, isAnswered === 'true'));
    }
    
    if (userId) {
      conditions.push(eq(prayerRequest.userId, userId));
    }
    
    if (search) {
      conditions.push(
        sql`(${prayerRequest.title} ILIKE ${'%' + search + '%'} OR ${prayerRequest.request} ILIKE ${'%' + search + '%'})`
      );
    }
    
    // Bangun query dengan filter
    let query = db.select({
      prayer: prayerRequest,
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(prayerRequest)
    .innerJoin(user, eq(prayerRequest.userId, user.id));
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    
    // Tambahkan sorting
    if (sortBy && sortOrder) {
      const sortColumn = prayerRequest[sortBy as keyof typeof prayerRequest];
      if (sortColumn) {
        query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));
      }
    } else {
      query = query.orderBy(desc(prayerRequest.createdAt));
    }
    
    // Tambahkan pagination
    const prayers = await query.limit(limit).offset(offset);
    
    // Hitung total prayers yang sesuai filter
    let countQuery = db.select({ count: count() })
      .from(prayerRequest)
      .innerJoin(user, eq(prayerRequest.userId, user.id));
      
    if (conditions.length > 0) {
      countQuery = countQuery.where(and(...conditions));
    }
    const totalCountResult = await countQuery;
    const totalCount = Number(totalCountResult[0].count);
    
    return NextResponse.json({
      prayers: prayers.map(p => ({
        ...p.prayer,
        user: p.user
      })),
      pagination: {
        page,
        limit,
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching prayer requests:', error);
    return NextResponse.json(
      { error: 'Failed to fetch prayer requests' },
      { status: 500 }
    );
  }
}

// POST /api/prayer - Membuat prayer request baru
export async function POST(request: Request) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const body = await request.json();
    const { title, request: prayerText, isPublic } = body;
    
    // Buat prayer request baru
    const newPrayer = await db.insert(prayerRequest).values({
      userId: authResult.user.id,
      title,
      request: prayerText,
      isPublic: isPublic || false
    }).returning();
    
    return NextResponse.json(newPrayer[0], { status: 201 });
  } catch (error) {
    console.error('Error creating prayer request:', error);
    return NextResponse.json(
      { error: 'Failed to create prayer request' },
      { status: 500 }
    );
  }
}

// GET /api/prayer/[id] - Mendapatkan prayer request berdasarkan ID
export async function GET_BY_ID(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Dapatkan prayer request dengan user info
    const prayers = await db.select({
      prayer: prayerRequest,
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(prayerRequest)
    .innerJoin(user, eq(prayerRequest.userId, user.id))
    .where(eq(prayerRequest.id, id));
    
    if (prayers.length === 0) {
      return NextResponse.json(
        { error: 'Prayer request not found' },
        { status: 404 }
      );
    }
    
    const prayer = prayers[0];
    
    // Periksa akses: admin bisa lihat semua, user lain hanya bisa lihat public atau milik sendiri
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isOwner = prayer.prayer.userId === authResult.user.id;
    const isPublic = prayer.prayer.isPublic;
    
    if (!isAdminUser && !isOwner && !isPublic) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Dapatkan prayer updates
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
        eq(prayerUpdate.prayerRequestId, id),
        eq(prayerUpdate.isPrivate, false) // Hanya tampilkan update yang tidak private
      )
    )
    .orderBy(desc(prayerUpdate.createdAt));
    
    return NextResponse.json({
      ...prayer.prayer,
      user: prayer.user,
      updates: updates.map(u => ({
        ...u.update,
        user: u.user
      }))
    });
  } catch (error) {
    console.error('Error fetching prayer request:', error);
    return NextResponse.json(
      { error: 'Failed to fetch prayer request' },
      { status: 500 }
    );
  }
}

// PUT /api/prayer/[id] - Memperbarui prayer request berdasarkan ID
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    const body = await request.json();
    
    // Dapatkan prayer request yang ada
    const existingPrayers = await db.select().from(prayerRequest).where(eq(prayerRequest.id, id));
    
    if (existingPrayers.length === 0) {
      return NextResponse.json(
        { error: 'Prayer request not found' },
        { status: 404 }
      );
    }
    
    const existingPrayer = existingPrayers[0];
    
    // Periksa apakah user adalah pemilik atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isOwner = existingPrayer.userId === authResult.user.id;
    
    if (!isAdminUser && !isOwner) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Jangan izinkan perubahan userId
    const { userId, ...updateData } = body;
    
    const updatedPrayer = await db.update(prayerRequest)
      .set(updateData)
      .where(eq(prayerRequest.id, id))
      .returning();
    
    return NextResponse.json(updatedPrayer[0]);
  } catch (error) {
    console.error('Error updating prayer request:', error);
    return NextResponse.json(
      { error: 'Failed to update prayer request' },
      { status: 500 }
    );
  }
}

// DELETE /api/prayer/[id] - Menghapus prayer request berdasarkan ID
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Dapatkan prayer request yang ada
    const existingPrayers = await db.select().from(prayerRequest).where(eq(prayerRequest.id, id));
    
    if (existingPrayers.length === 0) {
      return NextResponse.json(
        { error: 'Prayer request not found' },
        { status: 404 }
      );
    }
    
    const existingPrayer = existingPrayers[0];
    
    // Periksa apakah user adalah pemilik atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isOwner = existingPrayer.userId === authResult.user.id;
    
    if (!isAdminUser && !isOwner) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Hapus prayer updates terlebih dahulu
    await db.delete(prayerUpdate).where(eq(prayerUpdate.prayerRequestId, id));
    
    // Hapus prayer request
    const deletedPrayer = await db.delete(prayerRequest).where(eq(prayerRequest.id, id)).returning();
    
    return NextResponse.json({ message: 'Prayer request deleted successfully' });
  } catch (error) {
    console.error('Error deleting prayer request:', error);
    return NextResponse.json(
      { error: 'Failed to delete prayer request' },
      { status: 500 }
    );
  }
}