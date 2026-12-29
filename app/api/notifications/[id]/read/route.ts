import { NextResponse } from 'next/server';
import { db } from '@/db';
import { notification } from '@/db/schema/announcements';
import { eq, and } from 'drizzle-orm';
import { isAuthenticated } from '@/lib/middleware';

// PUT /api/notifications/[id]/read - Tandai notification sebagai sudah dibaca
export async function PUT(request: Request, { params }: { params: { id: string } }) {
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
    
    // Tandai sebagai sudah dibaca
    const updatedNotification = await db.update(notification)
      .set({
        isRead: true,
        readAt: new Date()
      })
      .where(eq(notification.id, id))
      .returning();
    
    return NextResponse.json(updatedNotification[0]);
  } catch (error) {
    console.error('Error marking notification as read:', error);
    return NextResponse.json(
      { error: 'Failed to mark notification as read' },
      { status: 500 }
    );
  }
}

// PUT /api/notifications/read - Tandai semua notification sebagai sudah dibaca
export async function PUT_ALL(request: Request) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    // Tandai semua notification sebagai sudah dibaca
    const updatedNotifications = await db.update(notification)
      .set({
        isRead: true,
        readAt: new Date()
      })
      .where(
        and(
          eq(notification.userId, authResult.user.id),
          eq(notification.isRead, false)
        )
      )
      .returning();
    
    return NextResponse.json({
      message: `Marked ${updatedNotifications.length} notifications as read`,
      count: updatedNotifications.length
    });
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    return NextResponse.json(
      { error: 'Failed to mark all notifications as read' },
      { status: 500 }
    );
  }
}