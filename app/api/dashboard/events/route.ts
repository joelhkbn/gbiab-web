import { NextResponse } from 'next/server';
import { db } from '@/db';
import { event, eventRegistration, eventAttendance } from '@/db/schema/events';
import { user } from '@/db/schema/auth';
import { count, eq, and, sql, desc } from 'drizzle-orm';
import { isAuthenticated } from '@/lib/middleware';

// GET /api/dashboard/events - Mendapatkan data ringkasan untuk dashboard events
export async function GET(request: Request) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    // Hitung total events
    const totalEventsResult = await db.select({ count: count() }).from(event);
    const totalEvents = totalEventsResult[0].count;
    
    // Hitung total active events
    const activeEventsResult = await db.select({ count: count() }).from(event).where(eq(event.isActive, true));
    const activeEvents = activeEventsResult[0].count;
    
    // Hitung total upcoming events (events yang start_date > sekarang)
    const upcomingEventsResult = await db.select({ count: count() }).from(event).where(
      and(
        eq(event.isActive, true),
        sql`${event.startDate} > NOW()`
      )
    );
    const upcomingEvents = upcomingEventsResult[0].count;
    
    // Hitung total past events (events yang end_date < sekarang)
    const pastEventsResult = await db.select({ count: count() }).from(event).where(
      and(
        eq(event.isActive, true),
        sql`${event.endDate} < NOW()`
      )
    );
    const pastEvents = pastEventsResult[0].count;
    
    // Hitung total event registrations
    const totalRegistrationsResult = await db.select({ count: count() }).from(eventRegistration);
    const totalRegistrations = totalRegistrationsResult[0].count;
    
    // Hitung total confirmed registrations
    const confirmedRegistrationsResult = await db.select({ count: count() }).from(eventRegistration).where(
      eq(eventRegistration.status, 'confirmed')
    );
    const confirmedRegistrations = confirmedRegistrationsResult[0].count;
    
    // Hitung total event attendance
    const totalAttendanceResult = await db.select({ count: count() }).from(eventAttendance).where(
      eq(eventAttendance.isCheckedIn, true)
    );
    const totalAttendance = totalAttendanceResult[0].count;
    
    // Dapatkan 5 events terbaru
    const recentEvents = await db.select().from(event).orderBy(desc(event.createdAt)).limit(5);
    
    // Data ringkasan untuk dashboard events
    const dashboardData = {
      events: {
        total: totalEvents,
        active: activeEvents,
        upcoming: upcomingEvents,
        past: pastEvents,
        recent: recentEvents,
      },
      registrations: {
        total: totalRegistrations,
        confirmed: confirmedRegistrations,
      },
      attendance: {
        total: totalAttendance,
      },
    };
    
    return NextResponse.json(dashboardData);
  } catch (error) {
    console.error('Error fetching events dashboard data:', error);
    return NextResponse.json(
      { error: 'Failed to fetch events dashboard data' },
      { status: 500 }
    );
  }
}