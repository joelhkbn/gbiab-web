import { NextResponse } from 'next/server';
import { db } from '@/db';
import { pledge } from '@/db/schema/donations';
import { user } from '@/db/schema/auth';
import { eq, and, sql, desc, asc, count, sum } from 'drizzle-orm';
import { isAuthenticated, isAdmin } from '@/lib/middleware';

// GET /api/pledges - Mendapatkan pledges dengan filter dan pagination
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
    
    const userId = url.searchParams.get('userId');
    const isActive = url.searchParams.get('isActive');
    const frequency = url.searchParams.get('frequency');
    const search = url.searchParams.get('search');
    const sortBy = url.searchParams.get('sortBy') || 'createdAt';
    const sortOrder = url.searchParams.get('sortOrder') || 'desc';
    
    // Bangun kondisi where
    const conditions = [];
    
    // Untuk user biasa, hanya tampilkan pledges milik mereka sendiri
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    
    if (!isAdminUser) {
      conditions.push(eq(pledge.userId, authResult.user.id));
    }
    
    if (userId) {
      conditions.push(eq(pledge.userId, userId));
    }
    
    if (isActive !== null) {
      conditions.push(eq(pledge.isActive, isActive === 'true'));
    }
    
    if (frequency) {
      conditions.push(eq(pledge.frequency, frequency));
    }
    
    if (search) {
      conditions.push(
        sql`(${user.name} ILIKE ${'%' + search + '%'} OR ${pledge.notes} ILIKE ${'%' + search + '%'})`
      );
    }
    
    // Bangun query dengan filter
    let query = db.select({
      pledge: pledge,
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(pledge)
    .leftJoin(user, eq(pledge.userId, user.id));
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    
    // Tambahkan sorting
    if (sortBy && sortOrder) {
      const sortColumn = pledge[sortBy as keyof typeof pledge];
      if (sortColumn) {
        query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));
      }
    } else {
      query = query.orderBy(desc(pledge.createdAt));
    }
    
    // Tambahkan pagination
    const pledges = await query.limit(limit).offset(offset);
    
    // Hitung total pledges yang sesuai filter
    let countQuery = db.select({ count: count() })
      .from(pledge)
      .leftJoin(user, eq(pledge.userId, user.id));
      
    if (conditions.length > 0) {
      countQuery = countQuery.where(and(...conditions));
    }
    const totalCountResult = await countQuery;
    const totalCount = Number(totalCountResult[0].count);
    
    // Hitung total amount pledges yang sesuai filter
    let sumQuery = db.select({ sum: sum(pledge.amount) })
      .from(pledge)
      .leftJoin(user, eq(pledge.userId, user.id));
      
    if (conditions.length > 0) {
      sumQuery = sumQuery.where(and(...conditions));
    }
    const totalAmountResult = await sumQuery;
    const totalAmount = totalAmountResult[0].sum || 0;
    
    return NextResponse.json({
      pledges: pledges.map(p => ({
        ...p.pledge,
        user: p.user
      })),
      pagination: {
        page,
        limit,
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      },
      summary: {
        totalAmount: Number(totalAmount)
      }
    });
  } catch (error) {
    console.error('Error fetching pledges:', error);
    return NextResponse.json(
      { error: 'Failed to fetch pledges' },
      { status: 500 }
    );
  }
}

// POST /api/pledges - Membuat pledge baru
export async function POST(request: Request) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const body = await request.json();
    const { amount, currency, frequency, startDate, endDate, notes } = body;
    
    // Buat pledge baru
    const newPledge = await db.insert(pledge).values({
      userId: authResult.user.id,
      amount,
      currency: currency || 'IDR',
      frequency: frequency || 'monthly',
      startDate: new Date(startDate),
      endDate: endDate ? new Date(endDate) : null,
      notes,
      isActive: true
    }).returning();
    
    return NextResponse.json(newPledge[0], { status: 201 });
  } catch (error) {
    console.error('Error creating pledge:', error);
    return NextResponse.json(
      { error: 'Failed to create pledge' },
      { status: 500 }
    );
  }
}

// GET /api/pledges/[id] - Mendapatkan pledge berdasarkan ID
export async function GET_BY_ID(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Dapatkan pledge dengan user info
    const pledges = await db.select({
      pledge: pledge,
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(pledge)
    .leftJoin(user, eq(pledge.userId, user.id))
    .where(eq(pledge.id, id));
    
    if (pledges.length === 0) {
      return NextResponse.json(
        { error: 'Pledge not found' },
        { status: 404 }
      );
    }
    
    const pledgeData = pledges[0];
    
    // Periksa apakah user adalah pemilik pledge atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isOwner = pledgeData.pledge.userId === authResult.user.id;
    
    if (!isAdminUser && !isOwner) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    return NextResponse.json({
      ...pledgeData.pledge,
      user: pledgeData.user
    });
  } catch (error) {
    console.error('Error fetching pledge:', error);
    return NextResponse.json(
      { error: 'Failed to fetch pledge' },
      { status: 500 }
    );
  }
}

// PUT /api/pledges/[id] - Memperbarui pledge berdasarkan ID
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    const body = await request.json();
    
    // Dapatkan pledge yang ada
    const existingPledges = await db.select().from(pledge).where(eq(pledge.id, id));
    
    if (existingPledges.length === 0) {
      return NextResponse.json(
        { error: 'Pledge not found' },
        { status: 404 }
      );
    }
    
    const existingPledge = existingPledges[0];
    
    // Periksa apakah user adalah pemilik pledge atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isOwner = existingPledge.userId === authResult.user.id;
    
    if (!isAdminUser && !isOwner) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Jangan izinkan perubahan userId
    const { userId, ...updateData } = body;
    
    // Konversi tanggal ke objek Date jika diperlukan
    if (updateData.startDate) {
      updateData.startDate = new Date(updateData.startDate);
    }
    
    if (updateData.endDate) {
      updateData.endDate = new Date(updateData.endDate);
    }
    
    const updatedPledge = await db.update(pledge)
      .set(updateData)
      .where(eq(pledge.id, id))
      .returning();
    
    return NextResponse.json(updatedPledge[0]);
  } catch (error) {
    console.error('Error updating pledge:', error);
    return NextResponse.json(
      { error: 'Failed to update pledge' },
      { status: 500 }
    );
  }
}

// DELETE /api/pledges/[id] - Menghapus pledge berdasarkan ID
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Dapatkan pledge yang ada
    const existingPledges = await db.select().from(pledge).where(eq(pledge.id, id));
    
    if (existingPledges.length === 0) {
      return NextResponse.json(
        { error: 'Pledge not found' },
        { status: 404 }
      );
    }
    
    const existingPledge = existingPledges[0];
    
    // Periksa apakah user adalah pemilik pledge atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isOwner = existingPledge.userId === authResult.user.id;
    
    if (!isAdminUser && !isOwner) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Hapus pledge
    const deletedPledge = await db.delete(pledge).where(eq(pledge.id, id)).returning();
    
    return NextResponse.json({ message: 'Pledge deleted successfully' });
  } catch (error) {
    console.error('Error deleting pledge:', error);
    return NextResponse.json(
      { error: 'Failed to delete pledge' },
      { status: 500 }
    );
  }
}