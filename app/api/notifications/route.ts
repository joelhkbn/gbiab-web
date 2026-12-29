import { NextResponse } from 'next/server';
import { db } from '@/db';
import { notification } from '@/db/schema/announcements';
import { user } from '@/db/schema/auth';
import { eq, and, sql, desc, asc, count } from 'drizzle-orm';
import { isAuthenticated, isAdmin } from '@/lib/middleware';

// GET /api/notifications - Mendapatkan notifications dengan filter dan pagination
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
    
    const isRead = url.searchParams.get('isRead');
    const type = url.searchParams.get('type');
    const search = url.searchParams.get('search');
    const sortBy = url.searchParams.get('sortBy') || 'createdAt';
    const sortOrder = url.searchParams.get('sortOrder') || 'desc';
    
    // Bangun kondisi where
    const conditions = [eq(notification.userId, authResult.user.id)];
    
    if (isRead !== null) {
      conditions.push(eq(notification.isRead, isRead === 'true'));
    }
    
    if (type) {
      conditions.push(eq(notification.type, type));
    }
    
    if (search) {
      conditions.push(
        sql`(${notification.title} ILIKE ${'%' + search + '%'} OR ${notification.message} ILIKE ${'%' + search + '%'})`
      );
    }
    
    // Bangun query dengan filter
    let query = db.select({
      notification: notification,
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(notification)
    .leftJoin(user, eq(notification.userId, user.id))
    .where(and(...conditions));
    
    // Tambahkan sorting
    if (sortBy && sortOrder) {
      const sortColumn = notification[sortBy as keyof typeof notification];
      if (sortColumn) {
        query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));
      }
    } else {
      query = query.orderBy(desc(notification.createdAt));
    }
    
    // Tambahkan pagination
    const notifications = await query.limit(limit).offset(offset);
    
    // Hitung total notifications yang sesuai filter
    let countQuery = db.select({ count: count() })
      .from(notification)
      .where(and(...conditions));
      
    const totalCountResult = await countQuery;
    const totalCount = Number(totalCountResult[0].count);
    
    return NextResponse.json({
      notifications: notifications.map(n => ({
        ...n.notification,
        user: n.user
      })),
      pagination: {
        page,
        limit,
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return NextResponse.json(
      { error: 'Failed to fetch notifications' },
      { status: 500 }
    );
  }
}

// POST /api/notifications - Membuat notification baru (hanya untuk admin)
export async function POST(request: Request) {
  try {
    // Cek autentikasi dan role admin
    const authResult = await isAdmin(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const body = await request.json();
    const { userId, title, message, type, relatedEntityId, relatedEntityType } = body;
    
    // Buat notification baru
    const newNotification = await db.insert(notification).values({
      userId,
      title,
      message,
      type: type || 'info',
      relatedEntityId,
      relatedEntityType,
      isRead: false
    }).returning();
    
    return NextResponse.json(newNotification[0], { status: 201 });
  } catch (error) {
    console.error('Error creating notification:', error);
    return NextResponse.json(
      { error: 'Failed to create notification' },
      { status: 500 }
    );
  }
}

// GET /api/notifications/[id] - Mendapatkan notification berdasarkan ID
export async function GET_BY_ID(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Dapatkan notification dengan user info
    const notifications = await db.select({
      notification: notification,
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(notification)
    .leftJoin(user, eq(notification.userId, user.id))
    .where(eq(notification.id, id));
    
    if (notifications.length === 0) {
      return NextResponse.json(
        { error: 'Notification not found' },
        { status: 404 }
      );
    }
    
    const notificationData = notifications[0];
    
    // Periksa apakah user adalah pemilik notification
    if (notificationData.notification.userId !== authResult.user.id) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    return NextResponse.json({
      ...notificationData.notification,
      user: notificationData.user
    });
  } catch (error) {
    console.error('Error fetching notification:', error);
    return NextResponse.json(
      { error: 'Failed to fetch notification' },
      { status: 500 }
    );
  }
}

// PUT /api/notifications/[id] - Memperbarui notification berdasarkan ID
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    const body = await request.json();
    
    // Dapatkan notification yang ada
    const existingNotifications = await db.select().from(notification).where(eq(notification.id, id));
    
    if (existingNotifications.length === 0) {
      return NextResponse.json(
        { error: 'Notification not found' },
        { status: 404 }
      );
    }
    
    const existingNotification = existingNotifications[0];
    
    // Periksa apakah user adalah pemilik notification
    if (existingNotification.userId !== authResult.user.id) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Jangan izinkan perubahan userId
    const { userId, ...updateData } = body;
    
    const updatedNotification = await db.update(notification)
      .set(updateData)
      .where(eq(notification.id, id))
      .returning();
    
    return NextResponse.json(updatedNotification[0]);
  } catch (error) {
    console.error('Error updating notification:', error);
    return NextResponse.json(
      { error: 'Failed to update notification' },
      { status: 500 }
    );
  }
}

// DELETE /api/notifications/[id] - Menghapus notification berdasarkan ID
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Dapatkan notification yang ada
    const existingNotifications = await db.select().from(notification).where(eq(notification.id, id));
    
    if (existingNotifications.length === 0) {
      return NextResponse.json(
        { error: 'Notification not found' },
        { status: 404 }
      );
    }
    
    const existingNotification = existingNotifications[0];
    
    // Periksa apakah user adalah pemilik notification
    if (existingNotification.userId !== authResult.user.id) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Hapus notification
    const deletedNotification = await db.delete(notification).where(eq(notification.id, id)).returning();
    
    return NextResponse.json({ message: 'Notification deleted successfully' });
  } catch (error) {
    console.error('Error deleting notification:', error);
    return NextResponse.json(
      { error: 'Failed to delete notification' },
      { status: 500 }
    );
  }
}