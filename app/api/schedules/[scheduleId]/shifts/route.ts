import { NextResponse } from 'next/server';
import { db } from '@/db';
import { schedule, shift } from '@/db/schema/schedules';
import { ministry, team } from '@/db/schema/ministries';
import { user } from '@/db/schema/auth';
import { eq, and, sql, desc, asc, count } from 'drizzle-orm';
import { isAuthenticated, isAdmin } from '@/lib/middleware';

// GET /api/schedules/[scheduleId]/shifts - Mendapatkan shifts dengan filter dan pagination
export async function GET(request: Request, { params }: { params: { scheduleId: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { scheduleId } = params;
    const url = new URL(request.url);
    
    // Parameter filter
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = parseInt(url.searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;
    
    const search = url.searchParams.get('search');
    const sortBy = url.searchParams.get('sortBy') || 'startTime';
    const sortOrder = url.searchParams.get('sortOrder') || 'asc';
    
    // Bangun kondisi where
    const conditions = [eq(shift.scheduleId, scheduleId)];
    
    // Dapatkan schedule untuk memeriksa akses
    const schedules = await db.select().from(schedule).where(eq(schedule.id, scheduleId));
    
    if (schedules.length === 0) {
      return NextResponse.json(
        { error: 'Schedule not found' },
        { status: 404 }
      );
    }
    
    if (search) {
      conditions.push(
        sql`(${shift.name} ILIKE ${'%' + search + '%'} OR ${shift.description} ILIKE ${'%' + search + '%'})`
      );
    }
    
    // Bangun query dengan filter
    let query = db.select({
      shift: shift,
      schedule: {
        id: schedule.id,
        title: schedule.title,
      }
    })
    .from(shift)
    .innerJoin(schedule, eq(shift.scheduleId, schedule.id))
    .where(and(...conditions));
    
    // Tambahkan sorting
    if (sortBy && sortOrder) {
      const sortColumn = shift[sortBy as keyof typeof shift];
      if (sortColumn) {
        query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));
      }
    } else {
      query = query.orderBy(asc(shift.startTime));
    }
    
    // Tambahkan pagination
    const shifts = await query.limit(limit).offset(offset);
    
    // Hitung total shifts yang sesuai filter
    let countQuery = db.select({ count: count() })
      .from(shift)
      .innerJoin(schedule, eq(shift.scheduleId, schedule.id))
      .where(and(...conditions));
      
    const totalCountResult = await countQuery;
    const totalCount = Number(totalCountResult[0].count);
    
    return NextResponse.json({
      shifts: shifts.map(s => ({
        ...s.shift,
        schedule: s.schedule
      })),
      pagination: {
        page,
        limit,
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching shifts:', error);
    return NextResponse.json(
      { error: 'Failed to fetch shifts' },
      { status: 500 }
    );
  }
}

// POST /api/schedules/[scheduleId]/shifts - Membuat shift baru
export async function POST(request: Request, { params }: { params: { scheduleId: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { scheduleId } = params;
    const body = await request.json();
    const { name, description, startTime, endTime, requiredVolunteers } = body;
    
    // Dapatkan schedule untuk memeriksa akses
    const schedules = await db.select({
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
    .where(eq(schedule.id, scheduleId));
    
    if (schedules.length === 0) {
      return NextResponse.json(
        { error: 'Schedule not found' },
        { status: 404 }
      );
    }
    
    const scheduleData = schedules[0];
    
    // Periksa apakah user adalah creator schedule atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isCreator = scheduleData.schedule.createdBy === authResult.user.id;
    
    if (!isAdminUser && !isCreator) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Buat shift baru
    const newShift = await db.insert(shift).values({
      scheduleId,
      name,
      description,
      startTime: new Date(startTime),
      endTime: new Date(endTime),
      requiredVolunteers: requiredVolunteers || 1
    }).returning();
    
    return NextResponse.json(newShift[0], { status: 201 });
  } catch (error) {
    console.error('Error creating shift:', error);
    return NextResponse.json(
      { error: 'Failed to create shift' },
      { status: 500 }
    );
  }
}

// GET /api/schedules/[scheduleId]/shifts/[id] - Mendapatkan shift berdasarkan ID
export async function GET_BY_ID(request: Request, { params }: { params: { scheduleId: string, id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { scheduleId, id } = params;
    
    // Dapatkan shift dengan schedule info
    const shifts = await db.select({
      shift: shift,
      schedule: {
        id: schedule.id,
        title: schedule.title,
      }
    })
    .from(shift)
    .innerJoin(schedule, eq(shift.scheduleId, schedule.id))
    .where(
      and(
        eq(shift.scheduleId, scheduleId),
        eq(shift.id, id)
      )
    );
    
    if (shifts.length === 0) {
      return NextResponse.json(
        { error: 'Shift not found' },
        { status: 404 }
      );
    }
    
    const shiftData = shifts[0];
    
    return NextResponse.json({
      ...shiftData.shift,
      schedule: shiftData.schedule
    });
  } catch (error) {
    console.error('Error fetching shift:', error);
    return NextResponse.json(
      { error: 'Failed to fetch shift' },
      { status: 500 }
    );
  }
}

// PUT /api/schedules/[scheduleId]/shifts/[id] - Memperbarui shift berdasarkan ID
export async function PUT(request: Request, { params }: { params: { scheduleId: string, id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { scheduleId, id } = params;
    const body = await request.json();
    
    // Dapatkan shift yang ada
    const existingShifts = await db.select().from(shift).where(eq(shift.id, id));
    
    if (existingShifts.length === 0) {
      return NextResponse.json(
        { error: 'Shift not found' },
        { status: 404 }
      );
    }
    
    const existingShift = existingShifts[0];
    
    // Periksa apakah scheduleId cocok
    if (existingShift.scheduleId !== scheduleId) {
      return NextResponse.json(
        { error: 'Shift not found in this schedule' },
        { status: 404 }
      );
    }
    
    // Dapatkan schedule untuk memeriksa akses
    const schedules = await db.select().from(schedule).where(eq(schedule.id, scheduleId));
    
    if (schedules.length === 0) {
      return NextResponse.json(
        { error: 'Schedule not found' },
        { status: 404 }
      );
    }
    
    const scheduleData = schedules[0];
    
    // Periksa apakah user adalah creator schedule atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isCreator = scheduleData.createdBy === authResult.user.id;
    
    if (!isAdminUser && !isCreator) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Jangan izinkan perubahan scheduleId
    const { scheduleId: sid, ...updateData } = body;
    
    // Konversi tanggal ke objek Date jika diperlukan
    if (updateData.startTime) {
      updateData.startTime = new Date(updateData.startTime);
    }
    
    if (updateData.endTime) {
      updateData.endTime = new Date(updateData.endTime);
    }
    
    const updatedShift = await db.update(shift)
      .set(updateData)
      .where(eq(shift.id, id))
      .returning();
    
    return NextResponse.json(updatedShift[0]);
  } catch (error) {
    console.error('Error updating shift:', error);
    return NextResponse.json(
      { error: 'Failed to update shift' },
      { status: 500 }
    );
  }
}

// DELETE /api/schedules/[scheduleId]/shifts/[id] - Menghapus shift berdasarkan ID
export async function DELETE(request: Request, { params }: { params: { scheduleId: string, id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { scheduleId, id } = params;
    
    // Dapatkan shift yang ada
    const existingShifts = await db.select().from(shift).where(eq(shift.id, id));
    
    if (existingShifts.length === 0) {
      return NextResponse.json(
        { error: 'Shift not found' },
        { status: 404 }
      );
    }
    
    const existingShift = existingShifts[0];
    
    // Periksa apakah scheduleId cocok
    if (existingShift.scheduleId !== scheduleId) {
      return NextResponse.json(
        { error: 'Shift not found in this schedule' },
        { status: 404 }
      );
    }
    
    // Dapatkan schedule untuk memeriksa akses
    const schedules = await db.select().from(schedule).where(eq(schedule.id, scheduleId));
    
    if (schedules.length === 0) {
      return NextResponse.json(
        { error: 'Schedule not found' },
        { status: 404 }
      );
    }
    
    const scheduleData = schedules[0];
    
    // Periksa apakah user adalah creator schedule atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isCreator = scheduleData.createdBy === authResult.user.id;
    
    if (!isAdminUser && !isCreator) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Hapus shift
    const deletedShift = await db.delete(shift).where(eq(shift.id, id)).returning();
    
    return NextResponse.json({ message: 'Shift deleted successfully' });
  } catch (error) {
    console.error('Error deleting shift:', error);
    return NextResponse.json(
      { error: 'Failed to delete shift' },
      { status: 500 }
    );
  }
}