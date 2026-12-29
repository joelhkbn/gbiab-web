import { NextResponse } from 'next/server';
import { db } from '@/db';
import { announcement, announcementRecipient } from '@/db/schema/announcements';
import { user } from '@/db/schema/auth';
import { role } from '@/db/schema/roles';
import { eq, and, sql, desc, asc, count, inArray } from 'drizzle-orm';
import { isAuthenticated, isAdmin } from '@/lib/middleware';

// GET /api/announcements - Mendapatkan announcements dengan filter dan pagination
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
    const createdBy = url.searchParams.get('createdBy');
    const search = url.searchParams.get('search');
    const sortBy = url.searchParams.get('sortBy') || 'publishedAt';
    const sortOrder = url.searchParams.get('sortOrder') || 'desc';
    
    // Bangun kondisi where
    const conditions = [];
    
    // Untuk user biasa, hanya tampilkan public announcements
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    
    if (!isAdminUser) {
      conditions.push(eq(announcement.isPublic, true));
    }
    
    if (isPublic !== null) {
      conditions.push(eq(announcement.isPublic, isPublic === 'true'));
    }
    
    if (createdBy) {
      conditions.push(eq(announcement.createdBy, createdBy));
    }
    
    if (search) {
      conditions.push(
        sql`(${announcement.title} ILIKE ${'%' + search + '%'} OR ${announcement.content} ILIKE ${'%' + search + '%'})`
      );
    }
    
    // Bangun query dengan filter
    let query = db.select({
      announcement: announcement,
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(announcement)
    .innerJoin(user, eq(announcement.createdBy, user.id));
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    
    // Tambahkan sorting
    if (sortBy && sortOrder) {
      const sortColumn = announcement[sortBy as keyof typeof announcement];
      if (sortColumn) {
        query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));
      }
    } else {
      query = query.orderBy(desc(announcement.publishedAt));
    }
    
    // Tambahkan pagination
    const announcements = await query.limit(limit).offset(offset);
    
    // Hitung total announcements yang sesuai filter
    let countQuery = db.select({ count: count() })
      .from(announcement)
      .innerJoin(user, eq(announcement.createdBy, user.id));
      
    if (conditions.length > 0) {
      countQuery = countQuery.where(and(...conditions));
    }
    const totalCountResult = await countQuery;
    const totalCount = Number(totalCountResult[0].count);
    
    return NextResponse.json({
      announcements: announcements.map(a => ({
        ...a.announcement,
        user: a.user
      })),
      pagination: {
        page,
        limit,
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching announcements:', error);
    return NextResponse.json(
      { error: 'Failed to fetch announcements' },
      { status: 500 }
    );
  }
}

// POST /api/announcements - Membuat announcement baru
export async function POST(request: Request) {
  try {
    // Cek autentikasi dan role admin
    const authResult = await isAdmin(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const body = await request.json();
    const { title, content, imageUrl, isPublic, recipients } = body;
    
    // Buat announcement baru
    const newAnnouncement = await db.insert(announcement).values({
      title,
      content,
      imageUrl,
      isPublic: isPublic || false,
      createdBy: authResult.user.id,
      publishedAt: new Date()
    }).returning();
    
    // Jika ada recipients, buat announcement recipients
    if (recipients && recipients.length > 0) {
      const recipientData = recipients.map((recipient: any) => ({
        announcementId: newAnnouncement[0].id,
        recipientType: recipient.type,
        recipientId: recipient.id
      }));
      
      await db.insert(announcementRecipient).values(recipientData);
    }
    
    return NextResponse.json(newAnnouncement[0], { status: 201 });
  } catch (error) {
    console.error('Error creating announcement:', error);
    return NextResponse.json(
      { error: 'Failed to create announcement' },
      { status: 500 }
    );
  }
}

// GET /api/announcements/[id] - Mendapatkan announcement berdasarkan ID
export async function GET_BY_ID(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Dapatkan announcement dengan user info
    const announcements = await db.select({
      announcement: announcement,
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(announcement)
    .innerJoin(user, eq(announcement.createdBy, user.id))
    .where(eq(announcement.id, id));
    
    if (announcements.length === 0) {
      return NextResponse.json(
        { error: 'Announcement not found' },
        { status: 404 }
      );
    }
    
    const announcementData = announcements[0];
    
    // Periksa akses: admin bisa lihat semua, user lain hanya bisa lihat public
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isPublic = announcementData.announcement.isPublic;
    
    if (!isAdminUser && !isPublic) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Dapatkan recipients
    const recipients = await db.select().from(announcementRecipient).where(
      eq(announcementRecipient.announcementId, id)
    );
    
    return NextResponse.json({
      ...announcementData.announcement,
      user: announcementData.user,
      recipients
    });
  } catch (error) {
    console.error('Error fetching announcement:', error);
    return NextResponse.json(
      { error: 'Failed to fetch announcement' },
      { status: 500 }
    );
  }
}

// PUT /api/announcements/[id] - Memperbarui announcement berdasarkan ID
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi dan role admin
    const authResult = await isAdmin(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    const body = await request.json();
    const { recipients, ...updateData } = body;
    
    // Jangan izinkan perubahan createdBy
    delete updateData.createdBy;
    
    const updatedAnnouncement = await db.update(announcement)
      .set(updateData)
      .where(eq(announcement.id, id))
      .returning();
    
    if (updatedAnnouncement.length === 0) {
      return NextResponse.json(
        { error: 'Announcement not found' },
        { status: 404 }
      );
    }
    
    // Jika ada recipients, hapus recipients lama dan buat yang baru
    if (recipients) {
      // Hapus recipients lama
      await db.delete(announcementRecipient).where(
        eq(announcementRecipient.announcementId, id)
      );
      
      // Buat recipients baru
      if (recipients.length > 0) {
        const recipientData = recipients.map((recipient: any) => ({
          announcementId: id,
          recipientType: recipient.type,
          recipientId: recipient.id
        }));
        
        await db.insert(announcementRecipient).values(recipientData);
      }
    }
    
    return NextResponse.json(updatedAnnouncement[0]);
  } catch (error) {
    console.error('Error updating announcement:', error);
    return NextResponse.json(
      { error: 'Failed to update announcement' },
      { status: 500 }
    );
  }
}

// DELETE /api/announcements/[id] - Menghapus announcement berdasarkan ID
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi dan role admin
    const authResult = await isAdmin(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Hapus announcement recipients terlebih dahulu
    await db.delete(announcementRecipient).where(
      eq(announcementRecipient.announcementId, id)
    );
    
    // Hapus announcement
    const deletedAnnouncement = await db.delete(announcement).where(eq(announcement.id, id)).returning();
    
    if (deletedAnnouncement.length === 0) {
      return NextResponse.json(
        { error: 'Announcement not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json({ message: 'Announcement deleted successfully' });
  } catch (error) {
    console.error('Error deleting announcement:', error);
    return NextResponse.json(
      { error: 'Failed to delete announcement' },
      { status: 500 }
    );
  }
}