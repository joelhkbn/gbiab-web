import { NextResponse } from 'next/server';
import { db } from '@/db';
import { announcement, notification } from '@/db/schema/announcements';
import { user } from '@/db/schema/auth';
import { count, eq, and, sql, desc } from 'drizzle-orm';
import { isAuthenticated } from '@/lib/middleware';

// GET /api/dashboard/announcements - Mendapatkan data ringkasan untuk dashboard announcements
export async function GET(request: Request) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    // Hitung total announcements
    const totalAnnouncementsResult = await db.select({ count: count() }).from(announcement);
    const totalAnnouncements = totalAnnouncementsResult[0].count;
    
    // Hitung total public announcements
    const publicAnnouncementsResult = await db.select({ count: count() }).from(announcement).where(eq(announcement.isPublic, true));
    const publicAnnouncements = publicAnnouncementsResult[0].count;
    
    // Hitung total notifications
    const totalNotificationsResult = await db.select({ count: count() }).from(notification);
    const totalNotifications = totalNotificationsResult[0].count;
    
    // Hitung total unread notifications untuk user ini
    const unreadNotificationsResult = await db.select({ count: count() }).from(notification).where(
      and(
        eq(notification.userId, authResult.user.id),
        eq(notification.isRead, false)
      )
    );
    const unreadNotifications = unreadNotificationsResult[0].count;
    
    // Dapatkan 5 announcements terbaru yang public
    const recentAnnouncements = await db.select({
      announcement: announcement,
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(announcement)
    .innerJoin(user, eq(announcement.createdBy, user.id))
    .where(eq(announcement.isPublic, true))
    .orderBy(desc(announcement.publishedAt))
    .limit(5);
    
    // Dapatkan 5 notifications terbaru untuk user ini
    const recentNotifications = await db.select({
      notification: notification,
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(notification)
    .innerJoin(user, eq(notification.userId, user.id))
    .where(eq(notification.userId, authResult.user.id))
    .orderBy(desc(notification.createdAt))
    .limit(5);
    
    // Data ringkasan untuk dashboard announcements
    const dashboardData = {
      announcements: {
        total: totalAnnouncements,
        public: publicAnnouncements,
        recent: recentAnnouncements.map(a => ({
          ...a.announcement,
          user: a.user
        }))
      },
      notifications: {
        total: totalNotifications,
        unread: unreadNotifications,
        recent: recentNotifications.map(n => ({
          ...n.notification,
          user: n.user
        }))
      },
    };
    
    return NextResponse.json(dashboardData);
  } catch (error) {
    console.error('Error fetching announcements dashboard data:', error);
    return NextResponse.json(
      { error: 'Failed to fetch announcements dashboard data' },
      { status: 500 }
    );
  }
}