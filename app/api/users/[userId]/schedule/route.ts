import { NextResponse } from 'next/server';
import { db } from '@/db';
import { assignment, shift, schedule } from '@/db/schema/schedules';
import { ministry, team } from '@/db/schema/ministries';
import { user } from '@/db/schema/auth';
import { eq, and, sql, desc, asc } from 'drizzle-orm';
import { isAuthenticated } from '@/lib/middleware';

// GET /api/users/[userId]/schedule - Mendapatkan jadwal personal user
export async function GET(request: Request, { params }: { params: { userId: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { userId } = params;
    
    // Periksa apakah user mengakses jadwal mereka sendiri atau admin yang mengakses
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isOwner = userId === authResult.user.id;
    
    if (!isAdminUser && !isOwner) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    const url = new URL(request.url);
    const startDate = url.searchParams.get('startDate');
    const endDate = url.searchParams.get('endDate');
    const status = url.searchParams.get('status');
    
    // Bangun kondisi where
    const conditions = [eq(assignment.userId, userId)];
    
    if (status) {
      conditions.push(eq(assignment.status, status));
    }
    
    if (startDate) {
      conditions.push(sql`${shift.startTime} >= ${new Date(startDate)}`);
    }
    
    if (endDate) {
      conditions.push(sql`${shift.endTime} <= ${new Date(endDate)}`);
    }
    
    // Dapatkan assignments dengan shift, schedule, ministry, dan team info
    const assignments = await db.select({
      assignment: assignment,
      shift: {
        id: shift.id,
        name: shift.name,
        description: shift.description,
        startTime: shift.startTime,
        endTime: shift.endTime,
      },
      schedule: {
        id: schedule.id,
        title: schedule.title,
        description: schedule.description,
      },
      ministry: {
        id: ministry.id,
        name: ministry.name,
      },
      team: {
        id: team.id,
        name: team.name,
      }
    })
    .from(assignment)
    .innerJoin(shift, eq(assignment.shiftId, shift.id))
    .innerJoin(schedule, eq(assignment.scheduleId, schedule.id))
    .innerJoin(ministry, eq(schedule.ministryId, ministry.id))
    .innerJoin(team, eq(schedule.teamId, team.id))
    .where(and(...conditions))
    .orderBy(asc(shift.startTime));
    
    // Format data untuk response
    const formattedAssignments = assignments.map(a => ({
      ...a.assignment,
      shift: a.shift,
      schedule: a.schedule,
      ministry: a.ministry,
      team: a.team
    }));
    
    return NextResponse.json({
      assignments: formattedAssignments,
      filters: {
        startDate,
        endDate,
        status
      }
    });
  } catch (error) {
    console.error('Error fetching user schedule:', error);
    return NextResponse.json(
      { error: 'Failed to fetch user schedule' },
      { status: 500 }
    );
  }
}