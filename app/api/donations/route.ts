import { NextResponse } from 'next/server';
import { db } from '@/db';
import { donation, donationReceipt } from '@/db/schema/donations';
import { user } from '@/db/schema/auth';
import { eq, and, sql, desc, asc, count, sum } from 'drizzle-orm';
import { isAuthenticated, isAdmin } from '@/lib/middleware';

// GET /api/donations - Mendapatkan donations dengan filter dan pagination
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
    const isAnonymous = url.searchParams.get('isAnonymous');
    const paymentMethod = url.searchParams.get('paymentMethod');
    const search = url.searchParams.get('search');
    const sortBy = url.searchParams.get('sortBy') || 'createdAt';
    const sortOrder = url.searchParams.get('sortOrder') || 'desc';
    
    // Bangun kondisi where
    const conditions = [];
    
    // Untuk user biasa, hanya tampilkan donations milik mereka sendiri
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    
    if (!isAdminUser) {
      conditions.push(eq(donation.userId, authResult.user.id));
    }
    
    if (userId) {
      conditions.push(eq(donation.userId, userId));
    }
    
    if (isAnonymous !== null) {
      conditions.push(eq(donation.isAnonymous, isAnonymous === 'true'));
    }
    
    if (paymentMethod) {
      conditions.push(eq(donation.paymentMethod, paymentMethod));
    }
    
    if (search) {
      conditions.push(
        sql`(${user.name} ILIKE ${'%' + search + '%'} OR ${donation.notes} ILIKE ${'%' + search + '%'})`
      );
    }
    
    // Bangun query dengan filter
    let query = db.select({
      donation: donation,
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(donation)
    .leftJoin(user, eq(donation.userId, user.id));
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    
    // Tambahkan sorting
    if (sortBy && sortOrder) {
      const sortColumn = donation[sortBy as keyof typeof donation];
      if (sortColumn) {
        query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));
      }
    } else {
      query = query.orderBy(desc(donation.createdAt));
    }
    
    // Tambahkan pagination
    const donations = await query.limit(limit).offset(offset);
    
    // Hitung total donations yang sesuai filter
    let countQuery = db.select({ count: count() })
      .from(donation)
      .leftJoin(user, eq(donation.userId, user.id));
      
    if (conditions.length > 0) {
      countQuery = countQuery.where(and(...conditions));
    }
    const totalCountResult = await countQuery;
    const totalCount = Number(totalCountResult[0].count);
    
    // Hitung total amount donations yang sesuai filter
    let sumQuery = db.select({ sum: sum(donation.amount) })
      .from(donation)
      .leftJoin(user, eq(donation.userId, user.id));
      
    if (conditions.length > 0) {
      sumQuery = sumQuery.where(and(...conditions));
    }
    const totalAmountResult = await sumQuery;
    const totalAmount = totalAmountResult[0].sum || 0;
    
    return NextResponse.json({
      donations: donations.map(d => ({
        ...d.donation,
        user: d.user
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
    console.error('Error fetching donations:', error);
    return NextResponse.json(
      { error: 'Failed to fetch donations' },
      { status: 500 }
    );
  }
}

// POST /api/donations - Membuat donation baru
export async function POST(request: Request) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const body = await request.json();
    const { amount, currency, paymentMethod, notes, isAnonymous } = body;
    
    // Buat donation baru
    const newDonation = await db.insert(donation).values({
      userId: authResult.user.id,
      amount,
      currency: currency || 'IDR',
      paymentMethod,
      notes,
      isAnonymous: isAnonymous || false,
      receiptSent: false
    }).returning();
    
    return NextResponse.json(newDonation[0], { status: 201 });
  } catch (error) {
    console.error('Error creating donation:', error);
    return NextResponse.json(
      { error: 'Failed to create donation' },
      { status: 500 }
    );
  }
}

// GET /api/donations/[id] - Mendapatkan donation berdasarkan ID
export async function GET_BY_ID(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Dapatkan donation dengan user info
    const donations = await db.select({
      donation: donation,
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(donation)
    .leftJoin(user, eq(donation.userId, user.id))
    .where(eq(donation.id, id));
    
    if (donations.length === 0) {
      return NextResponse.json(
        { error: 'Donation not found' },
        { status: 404 }
      );
    }
    
    const donationData = donations[0];
    
    // Periksa apakah user adalah pemilik donation atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isOwner = donationData.donation.userId === authResult.user.id;
    
    if (!isAdminUser && !isOwner) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Dapatkan donation receipt jika ada
    const receipts = await db.select().from(donationReceipt).where(
      eq(donationReceipt.donationId, id)
    );
    
    return NextResponse.json({
      ...donationData.donation,
      user: donationData.user,
      receipt: receipts.length > 0 ? receipts[0] : null
    });
  } catch (error) {
    console.error('Error fetching donation:', error);
    return NextResponse.json(
      { error: 'Failed to fetch donation' },
      { status: 500 }
    );
  }
}

// PUT /api/donations/[id] - Memperbarui donation berdasarkan ID
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    const body = await request.json();
    
    // Dapatkan donation yang ada
    const existingDonations = await db.select().from(donation).where(eq(donation.id, id));
    
    if (existingDonations.length === 0) {
      return NextResponse.json(
        { error: 'Donation not found' },
        { status: 404 }
      );
    }
    
    const existingDonation = existingDonations[0];
    
    // Periksa apakah user adalah pemilik donation atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isOwner = existingDonation.userId === authResult.user.id;
    
    if (!isAdminUser && !isOwner) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Jangan izinkan perubahan userId
    const { userId, ...updateData } = body;
    
    const updatedDonation = await db.update(donation)
      .set(updateData)
      .where(eq(donation.id, id))
      .returning();
    
    return NextResponse.json(updatedDonation[0]);
  } catch (error) {
    console.error('Error updating donation:', error);
    return NextResponse.json(
      { error: 'Failed to update donation' },
      { status: 500 }
    );
  }
}

// DELETE /api/donations/[id] - Menghapus donation berdasarkan ID
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Dapatkan donation yang ada
    const existingDonations = await db.select().from(donation).where(eq(donation.id, id));
    
    if (existingDonations.length === 0) {
      return NextResponse.json(
        { error: 'Donation not found' },
        { status: 404 }
      );
    }
    
    const existingDonation = existingDonations[0];
    
    // Periksa apakah user adalah pemilik donation atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isOwner = existingDonation.userId === authResult.user.id;
    
    if (!isAdminUser && !isOwner) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Hapus donation receipts terlebih dahulu
    await db.delete(donationReceipt).where(eq(donationReceipt.donationId, id));
    
    // Hapus donation
    const deletedDonation = await db.delete(donation).where(eq(donation.id, id)).returning();
    
    return NextResponse.json({ message: 'Donation deleted successfully' });
  } catch (error) {
    console.error('Error deleting donation:', error);
    return NextResponse.json(
      { error: 'Failed to delete donation' },
      { status: 500 }
    );
  }
}