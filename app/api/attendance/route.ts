import { NextResponse } from 'next/server';
import { db } from '@/db';
import { eventAttendance, event, eventRegistration } from '@/db/schema/events';
import { user } from '@/db/schema/auth';
import { eq, and, sql, desc, asc, count } from 'drizzle-orm';
import { isAuthenticated, isServant } from '@/lib/middleware';

// GET /api/attendance - Mendapatkan event attendance dengan filter dan pagination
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
    
    const eventId = url.searchParams.get('eventId');
    const userId = url.searchParams.get('userId');
    const isCheckedIn = url.searchParams.get('isCheckedIn');
    const search = url.searchParams.get('search');
    const sortBy = url.searchParams.get('sortBy') || 'createdAt';
    const sortOrder = url.searchParams.get('sortOrder') || 'desc';
    
    // Bangun kondisi where
    const conditions = [];
    
    // Hanya admin/servant yang bisa melihat semua attendance
    // User biasa hanya bisa melihat attendance milik mereka sendiri
    const userRoles = authResult.user.roles || [];
    const isAuthorized = userRoles.some((role: any) => 
      ['admin', 'leader', 'servant'].includes(role.name)
    );
    
    if (!isAuthorized && userId !== authResult.user.id) {
      conditions.push(eq(eventAttendance.userId, authResult.user.id));
    } else if (userId) {
      conditions.push(eq(eventAttendance.userId, userId));
    }
    
    if (eventId) {
      conditions.push(eq(eventAttendance.eventId, eventId));
    }
    
    if (isCheckedIn !== null) {
      conditions.push(eq(eventAttendance.isCheckedIn, isCheckedIn === 'true'));
    }
    
    if (search) {
      conditions.push(
        sql`(${user.name} ILIKE ${'%' + search + '%'} OR ${event.title} ILIKE ${'%' + search + '%'})`
      );
    }
    
    // Bangun query dengan filter
    let query = db.select({
      attendance: eventAttendance,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      event: {
        id: event.id,
        title: event.title,
      }
    })
    .from(eventAttendance)
    .innerJoin(user, eq(eventAttendance.userId, user.id))
    .innerJoin(event, eq(eventAttendance.eventId, event.id));
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    
    // Tambahkan sorting
    if (sortBy && sortOrder) {
      const sortColumn = eventAttendance[sortBy as keyof typeof eventAttendance];
      if (sortColumn) {
        query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));
      }
    } else {
      query = query.orderBy(desc(eventAttendance.createdAt));
    }
    
    // Tambahkan pagination
    const attendance = await query.limit(limit).offset(offset);
    
    // Hitung total attendance yang sesuai filter
    let countQuery = db.select({ count: count() })
      .from(eventAttendance)
      .innerJoin(user, eq(eventAttendance.userId, user.id))
      .innerJoin(event, eq(eventAttendance.eventId, event.id));
      
    if (conditions.length > 0) {
      countQuery = countQuery.where(and(...conditions));
    }
    const totalCountResult = await countQuery;
    const totalCount = Number(totalCountResult[0].count);
    
    return NextResponse.json({
      attendance: attendance.map(a => ({
        ...a.attendance,
        user: a.user,
        event: a.event
      })),
      pagination: {
        page,
        limit,
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching attendance:', error);
    return NextResponse.json(
      { error: 'Failed to fetch attendance' },
      { status: 500 }
    );
  }
}

// POST /api/attendance - Membuat event attendance baru (check-in)
export async function POST(request: Request) {
  try {
    // Cek autentikasi dan role servant/admin
    const authResult = await isServant(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const body = await request.json();
    const { eventId, userId } = body;
    
    // Validasi apakah event ada dan aktif
    const events = await db.select().from(event).where(
      and(eq(event.id, eventId), eq(event.isActive, true))
    );
    
    if (events.length === 0) {
      return NextResponse.json(
        { error: 'Event not found or inactive' },
        { status: 404 }
      );
    }
    
    // Validasi apakah user terdaftar untuk event
    const registrations = await db.select().from(eventRegistration).where(
      and(
        eq(eventRegistration.eventId, eventId),
        eq(eventRegistration.userId, userId),
        eq(eventRegistration.status, 'confirmed')
      )
    );
    
    if (registrations.length === 0) {
      return NextResponse.json(
        { error: 'User is not registered for this event or registration not confirmed' },
        { status: 400 }
      );
    }
    
    // Cek apakah sudah check-in
    const existingAttendance = await db.select().from(eventAttendance).where(
      and(
        eq(eventAttendance.eventId, eventId),
        eq(eventAttendance.userId, userId),
        eq(eventAttendance.isCheckedIn, true)
      )
    );
    
    if (existingAttendance.length > 0) {
      return NextResponse.json(
        { error: 'User already checked in for this event' },
        { status: 400 }
      );
    }
    
    // Buat attendance baru (check-in)
    const newAttendance = await db.insert(eventAttendance).values({
      eventId,
      userId,
      isCheckedIn: true,
      checkedInAt: new Date()
    }).returning();
    
    return NextResponse.json(newAttendance[0], { status: 201 });
  } catch (error) {
    console.error('Error creating attendance:', error);
    return NextResponse.json(
      { error: 'Failed to create attendance' },
      { status: 500 }
    );
  }
}

// GET /api/attendance/[id] - Mendapatkan event attendance berdasarkan ID
export async function GET_BY_ID(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Hanya admin/servant atau owner yang bisa melihat detail attendance
    const userRoles = authResult.user.roles || [];
    const isAuthorized = userRoles.some((role: any) => 
      ['admin', 'leader', 'servant'].includes(role.name)
    );
    
    const conditions = [eq(eventAttendance.id, id)];
    
    if (!isAuthorized) {
      conditions.push(eq(eventAttendance.userId, authResult.user.id));
    }
    
    const attendance = await db.select({
      attendance: eventAttendance,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      event: {
        id: event.id,
        title: event.title,
        description: event.description,
        startDate: event.startDate,
        endDate: event.endDate,
        location: event.location,
      }
    })
    .from(eventAttendance)
    .innerJoin(user, eq(eventAttendance.userId, user.id))
    .innerJoin(event, eq(eventAttendance.eventId, event.id))
    .where(and(...conditions));
    
    if (attendance.length === 0) {
      return NextResponse.json(
        { error: 'Attendance record not found or access denied' },
        { status: 404 }
      );
    }
    
    const attendanceRecord = attendance[0];
    
    return NextResponse.json({
      ...attendanceRecord.attendance,
      user: attendanceRecord.user,
      event: attendanceRecord.event
    });
  } catch (error) {
    console.error('Error fetching attendance:', error);
    return NextResponse.json(
      { error: 'Failed to fetch attendance' },
      { status: 500 }
    );
  }
}

// PUT /api/attendance/[id] - Memperbarui event attendance berdasarkan ID (check-out)
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi dan role servant/admin
    const authResult = await isServant(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    const body = await request.json();
    const { isCheckedIn, notes } = body;
    
    // Bangun data yang akan diupdate
    const updateData: any = {};
    
    if (isCheckedIn !== undefined) {
      updateData.isCheckedIn = isCheckedIn;
      
      if (isCheckedIn === true && !updateData.checkedInAt) {
        updateData.checkedInAt = new Date();
      }
      
      if (isCheckedIn === false && !updateData.checkedOutAt) {
        updateData.checkedOutAt = new Date();
      }
    }
    
    if (notes !== undefined) {
      updateData.notes = notes;
    }
    
    const updatedAttendance = await db.update(eventAttendance)
      .set(updateData)
      .where(eq(eventAttendance.id, id))
      .returning();
    
    if (updatedAttendance.length === 0) {
      return NextResponse.json(
        { error: 'Attendance record not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json(updatedAttendance[0]);
  } catch (error) {
    console.error('Error updating attendance:', error);
    return NextResponse.json(
      { error: 'Failed to update attendance' },
      { status: 500 }
    );
  }
}

// DELETE /api/attendance/[id] - Menghapus event attendance berdasarkan ID
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi dan role servant/admin
    const authResult = await isServant(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    const deletedAttendance = await db.delete(eventAttendance)
      .where(eq(eventAttendance.id, id))
      .returning();
    
    if (deletedAttendance.length === 0) {
      return NextResponse.json(
        { error: 'Attendance record not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json({ message: 'Attendance record deleted successfully' });
  } catch (error) {
    console.error('Error deleting attendance:', error);
    return NextResponse.json(
      { error: 'Failed to delete attendance' },
      { status: 500 }
    );
  }
}