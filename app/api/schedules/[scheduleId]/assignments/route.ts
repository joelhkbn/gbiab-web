import { NextResponse } from 'next/server';
import { db } from '@/db';
import { schedule, shift, assignment } from '@/db/schema/schedules';
import { ministry, team } from '@/db/schema/ministries';
import { user } from '@/db/schema/auth';
import { eq, and, sql, desc, asc, count } from 'drizzle-orm';
import { isAuthenticated, isAdmin } from '@/lib/middleware';

// GET /api/schedules/[scheduleId]/assignments - Mendapatkan assignments dengan filter dan pagination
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
    
    const shiftId = url.searchParams.get('shiftId');
    const userId = url.searchParams.get('userId');
    const status = url.searchParams.get('status');
    const search = url.searchParams.get('search');
    const sortBy = url.searchParams.get('sortBy') || 'createdAt';
    const sortOrder = url.searchParams.get('sortOrder') || 'desc';
    
    // Bangun kondisi where
    const conditions = [eq(assignment.scheduleId, scheduleId)];
    
    // Dapatkan schedule untuk memeriksa akses
    const schedules = await db.select().from(schedule).where(eq(schedule.id, scheduleId));
    
    if (schedules.length === 0) {
      return NextResponse.json(
        { error: 'Schedule not found' },
        { status: 404 }
      );
    }
    
    if (shiftId) {
      conditions.push(eq(assignment.shiftId, shiftId));
    }
    
    if (userId) {
      conditions.push(eq(assignment.userId, userId));
    }
    
    if (status) {
      conditions.push(eq(assignment.status, status));
    }
    
    if (search) {
      conditions.push(
        sql`(${user.name} ILIKE ${'%' + search + '%'} OR ${shift.name} ILIKE ${'%' + search + '%'})`
      );
    }
    
    // Bangun query dengan filter
    let query = db.select({
      assignment: assignment,
      shift: {
        id: shift.id,
        name: shift.name,
      },
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(assignment)
    .innerJoin(shift, eq(assignment.shiftId, shift.id))
    .innerJoin(user, eq(assignment.userId, user.id))
    .where(and(...conditions));
    
    // Tambahkan sorting
    if (sortBy && sortOrder) {
      const sortColumn = assignment[sortBy as keyof typeof assignment];
      if (sortColumn) {
        query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));
      }
    } else {
      query = query.orderBy(desc(assignment.createdAt));
    }
    
    // Tambahkan pagination
    const assignments = await query.limit(limit).offset(offset);
    
    // Hitung total assignments yang sesuai filter
    let countQuery = db.select({ count: count() })
      .from(assignment)
      .innerJoin(shift, eq(assignment.shiftId, shift.id))
      .innerJoin(user, eq(assignment.userId, user.id))
      .where(and(...conditions));
      
    const totalCountResult = await countQuery;
    const totalCount = Number(totalCountResult[0].count);
    
    return NextResponse.json({
      assignments: assignments.map(a => ({
        ...a.assignment,
        shift: a.shift,
        user: a.user
      })),
      pagination: {
        page,
        limit,
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching assignments:', error);
    return NextResponse.json(
      { error: 'Failed to fetch assignments' },
      { status: 500 }
    );
  }
}

// POST /api/schedules/[scheduleId]/assignments - Membuat assignment baru
export async function POST(request: Request, { params }: { params: { scheduleId: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { scheduleId } = params;
    const body = await request.json();
    const { shiftId, userId, status, notes } = body;
    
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
    
    // Jika bukan admin atau creator, hanya boleh membuat assignment untuk diri sendiri
    if (!isAdminUser && !isCreator && userId !== authResult.user.id) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Validasi shift
    const shifts = await db.select().from(shift).where(eq(shift.id, shiftId));
    if (shifts.length === 0) {
      return NextResponse.json(
        { error: 'Shift not found' },
        { status: 404 }
      );
    }
    
    // Validasi user
    const users = await db.select().from(user).where(eq(user.id, userId));
    if (users.length === 0) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }
    
    // Cek apakah assignment sudah ada
    const existingAssignments = await db.select().from(assignment).where(
      and(
        eq(assignment.shiftId, shiftId),
        eq(assignment.userId, userId)
      )
    );
    
    if (existingAssignments.length > 0) {
      return NextResponse.json(
        { error: 'Assignment already exists for this user and shift' },
        { status: 400 }
      );
    }
    
    // Buat assignment baru
    const newAssignment = await db.insert(assignment).values({
      scheduleId,
      shiftId,
      userId,
      status: status || 'pending',
      notes
    }).returning();
    
    return NextResponse.json(newAssignment[0], { status: 201 });
  } catch (error) {
    console.error('Error creating assignment:', error);
    return NextResponse.json(
      { error: 'Failed to create assignment' },
      { status: 500 }
    );
  }
}

// GET /api/schedules/[scheduleId]/assignments/[id] - Mendapatkan assignment berdasarkan ID
export async function GET_BY_ID(request: Request, { params }: { params: { scheduleId: string, id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { scheduleId, id } = params;
    
    // Dapatkan assignment dengan shift dan user info
    const assignments = await db.select({
      assignment: assignment,
      shift: {
        id: shift.id,
        name: shift.name,
        description: shift.description,
      },
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(assignment)
    .innerJoin(shift, eq(assignment.shiftId, shift.id))
    .innerJoin(user, eq(assignment.userId, user.id))
    .where(
      and(
        eq(assignment.scheduleId, scheduleId),
        eq(assignment.id, id)
      )
    );
    
    if (assignments.length === 0) {
      return NextResponse.json(
        { error: 'Assignment not found' },
        { status: 404 }
      );
    }
    
    const assignmentData = assignments[0];
    
    return NextResponse.json({
      ...assignmentData.assignment,
      shift: assignmentData.shift,
      user: assignmentData.user
    });
  } catch (error) {
    console.error('Error fetching assignment:', error);
    return NextResponse.json(
      { error: 'Failed to fetch assignment' },
      { status: 500 }
    );
  }
}

// PUT /api/schedules/[scheduleId]/assignments/[id] - Memperbarui assignment berdasarkan ID
export async function PUT(request: Request, { params }: { params: { scheduleId: string, id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { scheduleId, id } = params;
    const body = await request.json();
    
    // Dapatkan assignment yang ada
    const existingAssignments = await db.select().from(assignment).where(eq(assignment.id, id));
    
    if (existingAssignments.length === 0) {
      return NextResponse.json(
        { error: 'Assignment not found' },
        { status: 404 }
      );
    }
    
    const existingAssignment = existingAssignments[0];
    
    // Periksa apakah scheduleId cocok
    if (existingAssignment.scheduleId !== scheduleId) {
      return NextResponse.json(
        { error: 'Assignment not found in this schedule' },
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
    
    // Periksa apakah user adalah creator schedule, admin, atau pemilik assignment
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isCreator = scheduleData.createdBy === authResult.user.id;
    const isOwner = existingAssignment.userId === authResult.user.id;
    
    // Jika bukan admin atau creator, hanya boleh mengubah status menjadi confirmed/declined
    if (!isAdminUser && !isCreator && isOwner) {
      // Hanya izinkan perubahan status
      const allowedFields = ['status', 'notes'];
      const updateData: any = {};
      
      Object.keys(body).forEach(key => {
        if (allowedFields.includes(key)) {
          updateData[key] = body[key];
        }
      });
      
      // Jika status diubah ke confirmed, set confirmedAt
      if (updateData.status === 'confirmed' && !existingAssignment.confirmedAt) {
        updateData.confirmedAt = new Date();
      }
      
      // Jika status diubah ke declined, set declinedAt
      if (updateData.status === 'declined' && !existingAssignment.declinedAt) {
        updateData.declinedAt = new Date();
      }
      
      const updatedAssignment = await db.update(assignment)
        .set(updateData)
        .where(eq(assignment.id, id))
        .returning();
      
      return NextResponse.json(updatedAssignment[0]);
    }
    
    if (!isAdminUser && !isCreator) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Jangan izinkan perubahan scheduleId atau userId
    const { scheduleId: sid, userId, ...updateData } = body;
    
    // Jika status diubah ke confirmed, set confirmedAt
    if (updateData.status === 'confirmed' && !existingAssignment.confirmedAt) {
      updateData.confirmedAt = new Date();
    }
    
    // Jika status diubah ke declined, set declinedAt
    if (updateData.status === 'declined' && !existingAssignment.declinedAt) {
      updateData.declinedAt = new Date();
    }
    
    const updatedAssignment = await db.update(assignment)
      .set(updateData)
      .where(eq(assignment.id, id))
      .returning();
    
    return NextResponse.json(updatedAssignment[0]);
  } catch (error) {
    console.error('Error updating assignment:', error);
    return NextResponse.json(
      { error: 'Failed to update assignment' },
      { status: 500 }
    );
  }
}

// DELETE /api/schedules/[scheduleId]/assignments/[id] - Menghapus assignment berdasarkan ID
export async function DELETE(request: Request, { params }: { params: { scheduleId: string, id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { scheduleId, id } = params;
    
    // Dapatkan assignment yang ada
    const existingAssignments = await db.select().from(assignment).where(eq(assignment.id, id));
    
    if (existingAssignments.length === 0) {
      return NextResponse.json(
        { error: 'Assignment not found' },
        { status: 404 }
      );
    }
    
    const existingAssignment = existingAssignments[0];
    
    // Periksa apakah scheduleId cocok
    if (existingAssignment.scheduleId !== scheduleId) {
      return NextResponse.json(
        { error: 'Assignment not found in this schedule' },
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
    
    // Periksa apakah user adalah creator schedule, admin, atau pemilik assignment
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isCreator = scheduleData.createdBy === authResult.user.id;
    const isOwner = existingAssignment.userId === authResult.user.id;
    
    if (!isAdminUser && !isCreator && !isOwner) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Hapus assignment
    const deletedAssignment = await db.delete(assignment).where(eq(assignment.id, id)).returning();
    
    return NextResponse.json({ message: 'Assignment deleted successfully' });
  } catch (error) {
    console.error('Error deleting assignment:', error);
    return NextResponse.json(
      { error: 'Failed to delete assignment' },
      { status: 500 }
    );
  }
}