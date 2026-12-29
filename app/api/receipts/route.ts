import { NextResponse } from 'next/server';
import { db } from '@/db';
import { donation, donationReceipt } from '@/db/schema/donations';
import { user } from '@/db/schema/auth';
import { eq, and, sql, desc, asc, count } from 'drizzle-orm';
import { isAuthenticated, isAdmin } from '@/lib/middleware';

// GET /api/receipts - Mendapatkan donation receipts dengan filter dan pagination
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
    
    const donationId = url.searchParams.get('donationId');
    const search = url.searchParams.get('search');
    const sortBy = url.searchParams.get('sortBy') || 'createdAt';
    const sortOrder = url.searchParams.get('sortOrder') || 'desc';
    
    // Bangun kondisi where
    const conditions = [];
    
    // Untuk user biasa, hanya tampilkan receipts dari donations milik mereka sendiri
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    
    if (!isAdminUser) {
      conditions.push(eq(donation.userId, authResult.user.id));
    }
    
    if (donationId) {
      conditions.push(eq(donationReceipt.donationId, donationId));
    }
    
    if (search) {
      conditions.push(
        sql`(${donationReceipt.receiptNumber} ILIKE ${'%' + search + '%'} OR ${donationReceipt.sentTo} ILIKE ${'%' + search + '%'})`
      );
    }
    
    // Bangun query dengan filter
    let query = db.select({
      receipt: donationReceipt,
      donation: {
        id: donation.id,
        amount: donation.amount,
        currency: donation.currency,
      },
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(donationReceipt)
    .innerJoin(donation, eq(donationReceipt.donationId, donation.id))
    .leftJoin(user, eq(donation.userId, user.id));
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    
    // Tambahkan sorting
    if (sortBy && sortOrder) {
      const sortColumn = donationReceipt[sortBy as keyof typeof donationReceipt];
      if (sortColumn) {
        query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));
      }
    } else {
      query = query.orderBy(desc(donationReceipt.createdAt));
    }
    
    // Tambahkan pagination
    const receipts = await query.limit(limit).offset(offset);
    
    // Hitung total receipts yang sesuai filter
    let countQuery = db.select({ count: count() })
      .from(donationReceipt)
      .innerJoin(donation, eq(donationReceipt.donationId, donation.id))
      .leftJoin(user, eq(donation.userId, user.id));
      
    if (conditions.length > 0) {
      countQuery = countQuery.where(and(...conditions));
    }
    const totalCountResult = await countQuery;
    const totalCount = Number(totalCountResult[0].count);
    
    return NextResponse.json({
      receipts: receipts.map(r => ({
        ...r.receipt,
        donation: r.donation,
        user: r.user
      })),
      pagination: {
        page,
        limit,
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching donation receipts:', error);
    return NextResponse.json(
      { error: 'Failed to fetch donation receipts' },
      { status: 500 }
    );
  }
}

// POST /api/receipts - Membuat donation receipt baru (hanya untuk admin)
export async function POST(request: Request) {
  try {
    // Cek autentikasi dan role admin
    const authResult = await isAdmin(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const body = await request.json();
    const { donationId, receiptNumber, sentTo } = body;
    
    // Dapatkan donation untuk memastikan ada
    const donations = await db.select().from(donation).where(eq(donation.id, donationId));
    
    if (donations.length === 0) {
      return NextResponse.json(
        { error: 'Donation not found' },
        { status: 404 }
      );
    }
    
    // Cek apakah receipt sudah ada untuk donation ini
    const existingReceipts = await db.select().from(donationReceipt).where(
      eq(donationReceipt.donationId, donationId)
    );
    
    if (existingReceipts.length > 0) {
      return NextResponse.json(
        { error: 'Receipt already exists for this donation' },
        { status: 400 }
      );
    }
    
    // Buat donation receipt baru
    const newReceipt = await db.insert(donationReceipt).values({
      donationId,
      receiptNumber,
      sentTo,
      issuedAt: new Date()
    }).returning();
    
    // Update donation untuk menandai bahwa receipt sudah dikirim
    await db.update(donation).set({
      receiptSent: true
    }).where(eq(donation.id, donationId));
    
    return NextResponse.json(newReceipt[0], { status: 201 });
  } catch (error) {
    console.error('Error creating donation receipt:', error);
    return NextResponse.json(
      { error: 'Failed to create donation receipt' },
      { status: 500 }
    );
  }
}

// GET /api/receipts/[id] - Mendapatkan donation receipt berdasarkan ID
export async function GET_BY_ID(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Dapatkan donation receipt dengan donation dan user info
    const receipts = await db.select({
      receipt: donationReceipt,
      donation: {
        id: donation.id,
        amount: donation.amount,
        currency: donation.currency,
        userId: donation.userId,
      },
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(donationReceipt)
    .innerJoin(donation, eq(donationReceipt.donationId, donation.id))
    .leftJoin(user, eq(donation.userId, user.id))
    .where(eq(donationReceipt.id, id));
    
    if (receipts.length === 0) {
      return NextResponse.json(
        { error: 'Donation receipt not found' },
        { status: 404 }
      );
    }
    
    const receiptData = receipts[0];
    
    // Periksa apakah user adalah pemilik donation atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isOwner = receiptData.donation.userId === authResult.user.id;
    
    if (!isAdminUser && !isOwner) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    return NextResponse.json({
      ...receiptData.receipt,
      donation: receiptData.donation,
      user: receiptData.user
    });
  } catch (error) {
    console.error('Error fetching donation receipt:', error);
    return NextResponse.json(
      { error: 'Failed to fetch donation receipt' },
      { status: 500 }
    );
  }
}

// PUT /api/receipts/[id] - Memperbarui donation receipt berdasarkan ID (hanya untuk admin)
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi dan role admin
    const authResult = await isAdmin(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    const body = await request.json();
    
    // Dapatkan donation receipt yang ada
    const existingReceipts = await db.select().from(donationReceipt).where(eq(donationReceipt.id, id));
    
    if (existingReceipts.length === 0) {
      return NextResponse.json(
        { error: 'Donation receipt not found' },
        { status: 404 }
      );
    }
    
    // Jangan izinkan perubahan donationId
    const { donationId, ...updateData } = body;
    
    // Konversi tanggal ke objek Date jika diperlukan
    if (updateData.issuedAt) {
      updateData.issuedAt = new Date(updateData.issuedAt);
    }
    
    if (updateData.sentAt) {
      updateData.sentAt = new Date(updateData.sentAt);
    }
    
    const updatedReceipt = await db.update(donationReceipt)
      .set(updateData)
      .where(eq(donationReceipt.id, id))
      .returning();
    
    return NextResponse.json(updatedReceipt[0]);
  } catch (error) {
    console.error('Error updating donation receipt:', error);
    return NextResponse.json(
      { error: 'Failed to update donation receipt' },
      { status: 500 }
    );
  }
}

// DELETE /api/receipts/[id] - Menghapus donation receipt berdasarkan ID (hanya untuk admin)
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi dan role admin
    const authResult = await isAdmin(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Dapatkan donation receipt yang ada
    const existingReceipts = await db.select().from(donationReceipt).where(eq(donationReceipt.id, id));
    
    if (existingReceipts.length === 0) {
      return NextResponse.json(
        { error: 'Donation receipt not found' },
        { status: 404 }
      );
    }
    
    const existingReceipt = existingReceipts[0];
    
    // Update donation untuk menandai bahwa receipt belum dikirim
    await db.update(donation).set({
      receiptSent: false
    }).where(eq(donation.id, existingReceipt.donationId));
    
    // Hapus donation receipt
    const deletedReceipt = await db.delete(donationReceipt).where(eq(donationReceipt.id, id)).returning();
    
    return NextResponse.json({ message: 'Donation receipt deleted successfully' });
  } catch (error) {
    console.error('Error deleting donation receipt:', error);
    return NextResponse.json(
      { error: 'Failed to delete donation receipt' },
      { status: 500 }
    );
  }
}