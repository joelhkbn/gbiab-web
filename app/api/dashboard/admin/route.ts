import { NextResponse } from 'next/server';
import { db } from '@/db';
import { user, account } from '@/db/schema/auth';
import { role } from '@/db/schema/roles';
import { event } from '@/db/schema/events';
import { ministry } from '@/db/schema/ministries';
import { smallGroup } from '@/db/schema/groups';
import { donation } from '@/db/schema/donations';
import { count, eq, and, sql } from 'drizzle-orm';
import { isAdmin } from '@/lib/middleware';

// GET /api/dashboard/admin - Mendapatkan data ringkasan untuk dashboard admin
export async function GET(request: Request) {
  try {
    // Cek autentikasi dan role admin
    const authResult = await isAdmin(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    // Hitung total users
    const totalUsersResult = await db.select({ count: count() }).from(user);
    const totalUsers = totalUsersResult[0].count;
    
    // Hitung total verified users
    const verifiedUsersResult = await db.select({ count: count() }).from(user).where(eq(user.emailVerified, true));
    const verifiedUsers = verifiedUsersResult[0].count;
    
    // Hitung total roles
    const totalRolesResult = await db.select({ count: count() }).from(role);
    const totalRoles = totalRolesResult[0].count;
    
    // Hitung total events
    const totalEventsResult = await db.select({ count: count() }).from(event);
    const totalEvents = totalEventsResult[0].count;
    
    // Hitung total active events
    const activeEventsResult = await db.select({ count: count() }).from(event).where(eq(event.isActive, true));
    const activeEvents = activeEventsResult[0].count;
    
    // Hitung total ministries
    const totalMinistriesResult = await db.select({ count: count() }).from(ministry);
    const totalMinistries = totalMinistriesResult[0].count;
    
    // Hitung total active ministries
    const activeMinistriesResult = await db.select({ count: count() }).from(ministry).where(eq(ministry.isActive, true));
    const activeMinistries = activeMinistriesResult[0].count;
    
    // Hitung total small groups
    const totalGroupsResult = await db.select({ count: count() }).from(smallGroup);
    const totalGroups = totalGroupsResult[0].count;
    
    // Hitung total active small groups
    const activeGroupsResult = await db.select({ count: count() }).from(smallGroup).where(eq(smallGroup.isActive, true));
    const activeGroups = activeGroupsResult[0].count;
    
    // Hitung total donations
    const totalDonationsResult = await db.select({ 
      count: count(),
      totalAmount: sql<number>`SUM(${donation.amount})`
    }).from(donation);
    const totalDonations = totalDonationsResult[0].count;
    const totalDonationAmount = totalDonationsResult[0].totalAmount || 0;
    
    // Data ringkasan untuk dashboard admin
    const dashboardData = {
      users: {
        total: totalUsers,
        verified: verifiedUsers,
      },
      roles: {
        total: totalRoles,
      },
      events: {
        total: totalEvents,
        active: activeEvents,
      },
      ministries: {
        total: totalMinistries,
        active: activeMinistries,
      },
      groups: {
        total: totalGroups,
        active: activeGroups,
      },
      donations: {
        total: totalDonations,
        amount: totalDonationAmount,
      },
    };
    
    return NextResponse.json(dashboardData);
  } catch (error) {
    console.error('Error fetching admin dashboard data:', error);
    return NextResponse.json(
      { error: 'Failed to fetch admin dashboard data' },
      { status: 500 }
    );
  }
}