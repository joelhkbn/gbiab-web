import { NextResponse } from 'next/server';
import { db } from '@/db';
import { schedule, shift } from '@/db/schema/schedules';
import { ministry, team } from '@/db/schema/ministries';
import { user } from '@/db/schema/auth';
import { eq, and, sql, desc, asc, count } from 'drizzle-orm';
import { isAuthenticated, isAdmin } from '@/lib/middleware';

// GET /api/schedules - Mendapatkan schedules dengan filter dan pagination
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
    
    const ministryId = url.searchParams.get('ministryId');
    const teamId = url.searchParams.get('teamId');
    const isActive = url.searchParams.get('isActive');
    const createdBy = url.searchParams.get('createdBy');
    const search = url.searchParams.get('search');
    const sortBy = url.searchParams.get('sortBy') || 'createdAt';
    const sortOrder = url.searchParams.get('sortOrder') || 'desc';
    
    // Bangun kondisi where
    const conditions = [];
    
    if (ministryId) {
      conditions.push(eq(schedule.ministryId, ministryId));
    }
    
    if (teamId) {
      conditions.push(eq(schedule.teamId, teamId));
    }
    
    if (isActive !== null) {
      conditions.push(eq(schedule.isActive, isActive === 'true'));
    }
    
    if (createdBy) {
      conditions.push(eq(schedule.createdBy, createdBy));
    }
    
    if (search) {
      conditions.push(
        sql`(${schedule.title} ILIKE ${'%' + search + '%'} OR ${schedule.description} ILIKE ${'%' + search + '%'})`
      );
    }
    
    // Bangun query dengan filter
    let query = db.select({
      schedule: schedule,
      ministry: {
        id: ministry.id,
        name: ministry.name,
      },
      team: {
        id: team.id,
        name: team.name,
      },
      user: {
        id: user.id,
        name: user.name,
      },
      shiftCount: count(shift.id)
    })
    .from(schedule)
    .innerJoin(ministry, eq(schedule.ministryId, ministry.id))
    .innerJoin(team, eq(schedule.teamId, team.id))
    .innerJoin(user, eq(schedule.createdBy, user.id))
    .leftJoin(shift, eq(schedule.id, shift.scheduleId))
    .groupBy(schedule.id, ministry.id, team.id, user.id);
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    
    // Tambahkan sorting
    if (sortBy && sortOrder) {
      const sortColumn = schedule[sortBy as keyof typeof schedule];
      if (sortColumn) {
        query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));
      }
    } else {
      query = query.orderBy(desc(schedule.createdAt));
    }
    
    // Tambahkan pagination
    const schedules = await query.limit(limit).offset(offset);
    
    // Hitung total schedules yang sesuai filter
    let countQuery = db.select({ count: count() })
      .from(schedule)
      .innerJoin(ministry, eq(schedule.ministryId, ministry.id))
      .innerJoin(team, eq(schedule.teamId, team.id))
      .innerJoin(user, eq(schedule.createdBy, user.id));
      
    if (conditions.length > 0) {
      countQuery = countQuery.where(and(...conditions));
    }
    const totalCountResult = await countQuery;
    const totalCount = Number(totalCountResult[0].count);
    
    return NextResponse.json({
      schedules: schedules.map(s => ({
        ...s.schedule,
        ministry: s.ministry,
        team: s.team,
        user: s.user,
        shiftCount: Number(s.shiftCount)
      })),
      pagination: {
        page,
        limit,
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching schedules:', error);
    return NextResponse.json(
      { error: 'Failed to fetch schedules' },
      { status: 500 }
    );
  }
}

// POST /api/schedules - Membuat schedule baru
export async function POST(request: Request) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const body = await request.json();
    const { ministryId, teamId, title, description, startDate, endDate } = body;
    
    // Validasi ministry dan team
    const ministries = await db.select().from(ministry).where(eq(ministry.id, ministryId));
    if (ministries.length === 0) {
      return NextResponse.json(
        { error: 'Ministry not found' },
        { status: 404 }
      );
    }
    
    const teams = await db.select().from(team).where(eq(team.id, teamId));
    if (teams.length === 0) {
      return NextResponse.json(
        { error: 'Team not found' },
        { status: 404 }
      );
    }
    
    // Buat schedule baru
    const newSchedule = await db.insert(schedule).values({
      ministryId,
      teamId,
      title,
      description,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      createdBy: authResult.user.id,
      isActive: true
    }).returning();
    
    return NextResponse.json(newSchedule[0], { status: 201 });
  } catch (error) {
    console.error('Error creating schedule:', error);
    return NextResponse.json(
      { error: 'Failed to create schedule' },
      { status: 500 }
    );
  }
}

// GET /api/schedules/[id] - Mendapatkan schedule berdasarkan ID
export async function GET_BY_ID(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Dapatkan schedule dengan ministry, team, dan user info
    const schedules = await db.select({
      schedule: schedule,
      ministry: {
        id: ministry.id,
        name: ministry.name,
      },
      team: {
        id: team.id,
        name: team.name,
      },
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(schedule)
    .innerJoin(ministry, eq(schedule.ministryId, ministry.id))
    .innerJoin(team, eq(schedule.teamId, team.id))
    .innerJoin(user, eq(schedule.createdBy, user.id))
    .where(eq(schedule.id, id));
    
    if (schedules.length === 0) {
      return NextResponse.json(
        { error: 'Schedule not found' },
        { status: 404 }
      );
    }
    
    const scheduleData = schedules[0];
    
    return NextResponse.json({
      ...scheduleData.schedule,
      ministry: scheduleData.ministry,
      team: scheduleData.team,
      user: scheduleData.user
    });
  } catch (error) {
    console.error('Error fetching schedule:', error);
    return NextResponse.json(
      { error: 'Failed to fetch schedule' },
      { status: 500 }
    );
  }
}

// PUT /api/schedules/[id] - Memperbarui schedule berdasarkan ID
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    const body = await request.json();
    
    // Dapatkan schedule yang ada
    const existingSchedules = await db.select().from(schedule).where(eq(schedule.id, id));
    
    if (existingSchedules.length === 0) {
      return NextResponse.json(
        { error: 'Schedule not found' },
        { status: 404 }
      );
    }
    
    const existingSchedule = existingSchedules[0];
    
    // Periksa apakah user adalah creator schedule atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isCreator = existingSchedule.createdBy === authResult.user.id;
    
    if (!isAdminUser && !isCreator) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Jangan izinkan perubahan ministryId, teamId, atau createdBy
    const { ministryId, teamId, createdBy, ...updateData } = body;
    
    // Konversi tanggal ke objek Date jika diperlukan
    if (updateData.startDate) {
      updateData.startDate = new Date(updateData.startDate);
    }
    
    if (updateData.endDate) {
      updateData.endDate = new Date(updateData.endDate);
    }
    
    const updatedSchedule = await db.update(schedule)
      .set(updateData)
      .where(eq(schedule.id, id))
      .returning();
    
    return NextResponse.json(updatedSchedule[0]);
  } catch (error) {
    console.error('Error updating schedule:', error);
    return NextResponse.json(
      { error: 'Failed to update schedule' },
      { status: 500 }
    );
  }
}

// DELETE /api/schedules/[id] - Menghapus schedule berdasarkan ID
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi dan role admin
    const authResult = await isAdmin(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Hapus shifts terlebih dahulu
    await db.delete(shift).where(eq(shift.scheduleId, id));
    
    // Hapus schedule
    const deletedSchedule = await db.delete(schedule).where(eq(schedule.id, id)).returning();
    
    if (deletedSchedule.length === 0) {
      return NextResponse.json(
        { error: 'Schedule not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json({ message: 'Schedule deleted successfully' });
  } catch (error) {
    console.error('Error deleting schedule:', error);
    return NextResponse.json(
      { error: 'Failed to delete schedule' },
      { status: 500 }
    );
  }
}