import { NextResponse } from 'next/server';
import { db } from '@/db';
import { prayerRequest, prayerUpdate } from '@/db/schema/prayer';
import { user } from '@/db/schema/auth';
import { count, eq, and, sql, desc } from 'drizzle-orm';
import { isAuthenticated } from '@/lib/middleware';

// GET /api/dashboard/prayer - Mendapatkan data ringkasan untuk dashboard prayer requests
export async function GET(request: Request) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    // Hitung total prayer requests
    const totalPrayersResult = await db.select({ count: count() }).from(prayerRequest);
    const totalPrayers = totalPrayersResult[0].count;
    
    // Hitung total public prayer requests
    const publicPrayersResult = await db.select({ count: count() }).from(prayerRequest).where(eq(prayerRequest.isPublic, true));
    const publicPrayers = publicPrayersResult[0].count;
    
    // Hitung total answered prayer requests
    const answeredPrayersResult = await db.select({ count: count() }).from(prayerRequest).where(eq(prayerRequest.isAnswered, true));
    const answeredPrayers = answeredPrayersResult[0].count;
    
    // Hitung total prayer updates
    const totalUpdatesResult = await db.select({ count: count() }).from(prayerUpdate);
    const totalUpdates = totalUpdatesResult[0].count;
    
    // Dapatkan 5 prayer requests terbaru yang public
    const recentPrayers = await db.select({
      prayer: prayerRequest,
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(prayerRequest)
    .innerJoin(user, eq(prayerRequest.userId, user.id))
    .where(eq(prayerRequest.isPublic, true))
    .orderBy(desc(prayerRequest.createdAt))
    .limit(5);
    
    // Data ringkasan untuk dashboard prayer
    const dashboardData = {
      prayers: {
        total: totalPrayers,
        public: publicPrayers,
        answered: answeredPrayers,
        recent: recentPrayers.map(p => ({
          ...p.prayer,
          user: p.user
        }))
      },
      updates: {
        total: totalUpdates,
      },
    };
    
    return NextResponse.json(dashboardData);
  } catch (error) {
    console.error('Error fetching prayer dashboard data:', error);
    return NextResponse.json(
      { error: 'Failed to fetch prayer dashboard data' },
      { status: 500 }
    );
  }
}