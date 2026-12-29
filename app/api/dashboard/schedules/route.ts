import { NextResponse } from 'next/server';
import { db } from '@/db';
import { schedule, shift, assignment } from '@/db/schema/schedules';
import { ministry, team } from '@/db/schema/ministries';
import { user } from '@/db/schema/auth';
import { count, eq, and, sql, desc, sum } from 'drizzle-orm';
import { isAuthenticated } from '@/lib/middleware';

// GET /api/dashboard/schedules - Mendapatkan data ringkasan untuk dashboard scheduling
export async function GET(request: Request) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    // Hitung total schedules
    const totalSchedulesResult = await db.select({ count: count() }).from(schedule);
    const totalSchedules = totalSchedulesResult[0].count;
    
    // Hitung total active schedules
    const activeSchedulesResult = await db.select({ count: count() }).from(schedule).where(eq(schedule.isActive, true));
    const activeSchedules = activeSchedulesResult[0].count;
    
    // Hitung total shifts
    const totalShiftsResult = await db.select({ count: count() }).from(shift);
    const totalShifts = totalShiftsResult[0].count;
    
    // Hitung total assignments
    const totalAssignmentsResult = await db.select({ count: count() }).from(assignment);
    const totalAssignments = totalAssignmentsResult[0].count;
    
    // Hitung total confirmed assignments
    const confirmedAssignmentsResult = await db.select({ count: count() }).from(assignment).where(eq(assignment.status, 'confirmed'));
    const confirmedAssignments = confirmedAssignmentsResult[0].count;
    
    // Dapatkan 5 schedules terbaru yang active
    const recentSchedules = await db.select({
      schedule: schedule,
      ministry: {
        id: ministry.id,
        name: ministry.name,
      },
      team: {
        id: team.id,
        name: team.name,
      }
    })
    .from(schedule)
    .innerJoin(ministry, eq(schedule.ministryId, ministry.id))
    .innerJoin(team, eq(schedule.teamId, team.id))
    .where(eq(schedule.isActive, true))
    .orderBy(desc(schedule.createdAt))
    .limit(5);
    
    // Dapatkan assignments berdasarkan status
    const assignmentsByStatus = await db.select({
      status: assignment.status,
      count: count(assignment.id)
    })
    .from(assignment)
    .groupBy(assignment.status);
    
    // Format data assignments berdasarkan status
    const assignmentsStatusData: Record<string, number> = {};
    assignmentsByStatus.forEach(item => {
      assignmentsStatusData[item.status] = Number(item.count);
    });
    
    // Data ringkasan untuk dashboard schedules
    const dashboardData = {
      schedules: {
        total: totalSchedules,
        active: activeSchedules,
        recent: recentSchedules.map(s => ({
          ...s.schedule,
          ministry: s.ministry,
          team: s.team
        }))
      },
      shifts: {
        total: totalShifts,
      },
      assignments: {
        total: totalAssignments,
        confirmed: confirmedAssignments,
        byStatus: assignmentsStatusData
      },
    };
    
    return NextResponse.json(dashboardData);
  } catch (error) {
    console.error('Error fetching schedules dashboard data:', error);
    return NextResponse.json(
      { error: 'Failed to fetch schedules dashboard data' },
      { status: 500 }
    );
  }
}