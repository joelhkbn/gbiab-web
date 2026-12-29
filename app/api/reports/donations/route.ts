import { NextResponse } from 'next/server';
import { db } from '@/db';
import { donation, pledge } from '@/db/schema/donations';
import { user } from '@/db/schema/auth';
import { eq, and, sql, desc, asc, count, sum, gt, gte, lte } from 'drizzle-orm';
import { isAuthenticated, isAdmin } from '@/lib/middleware';

// GET /api/reports/donations - Mendapatkan laporan donations
export async function GET(request: Request) {
  try {
    // Cek autentikasi dan role admin
    const authResult = await isAdmin(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const url = new URL(request.url);
    
    // Parameter filter
    const startDate = url.searchParams.get('startDate');
    const endDate = url.searchParams.get('endDate');
    const groupBy = url.searchParams.get('groupBy') || 'day'; // day, month, year
    const currency = url.searchParams.get('currency') || 'IDR';
    
    // Bangun kondisi where
    const conditions = [eq(donation.currency, currency)];
    
    if (startDate) {
      conditions.push(gte(donation.createdAt, new Date(startDate)));
    }
    
    if (endDate) {
      conditions.push(lte(donation.createdAt, new Date(endDate)));
    }
    
    // Laporan berdasarkan periode
    let groupByClause;
    switch (groupBy) {
      case 'year':
        groupByClause = sql`DATE_TRUNC('year', ${donation.createdAt})`;
        break;
      case 'month':
        groupByClause = sql`DATE_TRUNC('month', ${donation.createdAt})`;
        break;
      default: // day
        groupByClause = sql`DATE(${donation.createdAt})`;
    }
    
    // Dapatkan data donations per periode
    const donationsByPeriod = await db.select({
      period: groupByClause,
      totalAmount: sum(donation.amount),
      count: count(donation.id)
    })
    .from(donation)
    .where(and(...conditions))
    .groupBy(groupByClause)
    .orderBy(asc(groupByClause));
    
    // Dapatkan total keseluruhan
    const totalResult = await db.select({
      totalAmount: sum(donation.amount),
      count: count(donation.id)
    })
    .from(donation)
    .where(and(...conditions));
    
    // Dapatkan 10 donors terbesar
    const topDonors = await db.select({
      user: {
        id: user.id,
        name: user.name,
      },
      totalAmount: sum(donation.amount),
      count: count(donation.id)
    })
    .from(donation)
    .innerJoin(user, eq(donation.userId, user.id))
    .where(and(...conditions))
    .groupBy(user.id, user.name)
    .orderBy(desc(sum(donation.amount)))
    .limit(10);
    
    // Dapatkan statistik pledges
    const pledgeConditions = [eq(pledge.currency, currency)];
    
    if (startDate) {
      pledgeConditions.push(gte(pledge.startDate, new Date(startDate)));
    }
    
    if (endDate) {
      pledgeConditions.push(lte(pledge.startDate, new Date(endDate)));
    }
    
    const pledgeStats = await db.select({
      totalAmount: sum(pledge.amount),
      count: count(pledge.id),
      activeCount: count(pledge.id).filter(eq(pledge.isActive, true))
    })
    .from(pledge)
    .where(and(...pledgeConditions));
    
    // Format data untuk response
    const formattedDonationsByPeriod = donationsByPeriod.map(item => ({
      period: item.period,
      totalAmount: Number(item.totalAmount),
      count: Number(item.count)
    }));
    
    const formattedTopDonors = topDonors.map(item => ({
      user: item.user,
      totalAmount: Number(item.totalAmount),
      count: Number(item.count)
    }));
    
    return NextResponse.json({
      summary: {
        totalAmount: Number(totalResult[0].totalAmount || 0),
        count: Number(totalResult[0].count),
        currency
      },
      donationsByPeriod: formattedDonationsByPeriod,
      topDonors: formattedTopDonors,
      pledges: {
        totalAmount: Number(pledgeStats[0].totalAmount || 0),
        count: Number(pledgeStats[0].count),
        activeCount: Number(pledgeStats[0].activeCount)
      },
      filters: {
        startDate,
        endDate,
        groupBy,
        currency
      }
    });
  } catch (error) {
    console.error('Error fetching donation reports:', error);
    return NextResponse.json(
      { error: 'Failed to fetch donation reports' },
      { status: 500 }
    );
  }
}