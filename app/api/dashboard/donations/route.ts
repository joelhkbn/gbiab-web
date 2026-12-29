import { NextResponse } from 'next/server';
import { db } from '@/db';
import { donation, pledge, donationReceipt } from '@/db/schema/donations';
import { user } from '@/db/schema/auth';
import { count, eq, and, sql, desc, sum } from 'drizzle-orm';
import { isAuthenticated } from '@/lib/middleware';

// GET /api/dashboard/donations - Mendapatkan data ringkasan untuk dashboard donations
export async function GET(request: Request) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    // Hitung total donations
    const totalDonationsResult = await db.select({ count: count() }).from(donation);
    const totalDonations = totalDonationsResult[0].count;
    
    // Hitung total donation amount
    const totalAmountResult = await db.select({ 
      total: sum(donation.amount) 
    }).from(donation);
    const totalAmount = totalAmountResult[0].total || 0;
    
    // Hitung total pledges
    const totalPledgesResult = await db.select({ count: count() }).from(pledge);
    const totalPledges = totalPledgesResult[0].count;
    
    // Hitung total active pledges
    const activePledgesResult = await db.select({ count: count() }).from(pledge).where(eq(pledge.isActive, true));
    const activePledges = activePledgesResult[0].count;
    
    // Hitung total donation receipts
    const totalReceiptsResult = await db.select({ count: count() }).from(donationReceipt);
    const totalReceipts = totalReceiptsResult[0].count;
    
    // Dapatkan 5 donations terbaru
    const recentDonations = await db.select({
      donation: donation,
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(donation)
    .innerJoin(user, eq(donation.userId, user.id))
    .orderBy(desc(donation.createdAt))
    .limit(5);
    
    // Data ringkasan untuk dashboard donations
    const dashboardData = {
      donations: {
        total: totalDonations,
        amount: Number(totalAmount),
        recent: recentDonations.map(d => ({
          ...d.donation,
          user: d.user
        }))
      },
      pledges: {
        total: totalPledges,
        active: activePledges,
      },
      receipts: {
        total: totalReceipts,
      },
    };
    
    return NextResponse.json(dashboardData);
  } catch (error) {
    console.error('Error fetching donations dashboard data:', error);
    return NextResponse.json(
      { error: 'Failed to fetch donations dashboard data' },
      { status: 500 }
    );
  }
}