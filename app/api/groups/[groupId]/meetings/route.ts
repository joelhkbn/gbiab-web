import { NextResponse } from 'next/server';
import { db } from '@/db';
import { smallGroup, groupMeeting, groupMember } from '@/db/schema/groups';
import { user } from '@/db/schema/auth';
import { eq, and, sql, desc, asc, count, inArray } from 'drizzle-orm';
import { isAuthenticated, isAdmin } from '@/lib/middleware';

// GET /api/groups/[groupId]/meetings - Mendapatkan group meetings dengan filter dan pagination
export async function GET(request: Request, { params }: { params: { groupId: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { groupId } = params;
    const url = new URL(request.url);
    
    // Parameter filter
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = parseInt(url.searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;
    
    const search = url.searchParams.get('search');
    const sortBy = url.searchParams.get('sortBy') || 'meetingDate';
    const sortOrder = url.searchParams.get('sortOrder') || 'desc';
    
    // Bangun kondisi where
    const conditions = [eq(groupMeeting.groupId, groupId)];
    
    // Dapatkan group untuk memeriksa akses
    const groups = await db.select().from(smallGroup).where(eq(smallGroup.id, groupId));
    
    if (groups.length === 0) {
      return NextResponse.json(
        { error: 'Group not found' },
        { status: 404 }
      );
    }
    
    if (search) {
      conditions.push(
        sql`(${groupMeeting.title} ILIKE ${'%' + search + '%'} OR ${groupMeeting.description} ILIKE ${'%' + search + '%'})`
      );
    }
    
    // Bangun query dengan filter
    let query = db.select({
      meeting: groupMeeting,
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(groupMeeting)
    .innerJoin(user, eq(groupMeeting.createdBy, user.id))
    .where(and(...conditions));
    
    // Tambahkan sorting
    if (sortBy && sortOrder) {
      const sortColumn = groupMeeting[sortBy as keyof typeof groupMeeting];
      if (sortColumn) {
        query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));
      }
    } else {
      query = query.orderBy(desc(groupMeeting.meetingDate));
    }
    
    // Tambahkan pagination
    const meetings = await query.limit(limit).offset(offset);
    
    // Hitung total meetings yang sesuai filter
    let countQuery = db.select({ count: count() })
      .from(groupMeeting)
      .innerJoin(user, eq(groupMeeting.createdBy, user.id))
      .where(and(...conditions));
      
    const totalCountResult = await countQuery;
    const totalCount = Number(totalCountResult[0].count);
    
    return NextResponse.json({
      meetings: meetings.map(m => ({
        ...m.meeting,
        user: m.user
      })),
      pagination: {
        page,
        limit,
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching group meetings:', error);
    return NextResponse.json(
      { error: 'Failed to fetch group meetings' },
      { status: 500 }
    );
  }
}

// POST /api/groups/[groupId]/meetings - Membuat group meeting baru
export async function POST(request: Request, { params }: { params: { groupId: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { groupId } = params;
    const body = await request.json();
    const { title, description, meetingDate, startTime, endTime, location } = body;
    
    // Dapatkan group untuk memeriksa akses
    const groups = await db.select().from(smallGroup).where(eq(smallGroup.id, groupId));
    
    if (groups.length === 0) {
      return NextResponse.json(
        { error: 'Group not found' },
        { status: 404 }
      );
    }
    
    const group = groups[0];
    
    // Periksa apakah user adalah creator group, leader, atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isCreator = group.createdBy === authResult.user.id;
    
    // Dapatkan role user dalam group
    const userMemberships = await db.select().from(groupMember).where(
      and(
        eq(groupMember.groupId, groupId),
        eq(groupMember.userId, authResult.user.id)
      )
    );
    
    const isLeader = userMemberships.length > 0 && userMemberships[0].role === 'leader';
    const isMember = userMemberships.length > 0 && userMemberships[0].isActive;
    
    if (!isAdminUser && !isCreator && !isLeader && !isMember) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Buat group meeting baru
    const newMeeting = await db.insert(groupMeeting).values({
      groupId,
      title,
      description,
      meetingDate: new Date(meetingDate),
      startTime: new Date(startTime),
      endTime: new Date(endTime),
      location,
      createdBy: authResult.user.id
    }).returning();
    
    return NextResponse.json(newMeeting[0], { status: 201 });
  } catch (error) {
    console.error('Error creating group meeting:', error);
    return NextResponse.json(
      { error: 'Failed to create group meeting' },
      { status: 500 }
    );
  }
}

// GET /api/groups/[groupId]/meetings/[id] - Mendapatkan group meeting berdasarkan ID
export async function GET_BY_ID(request: Request, { params }: { params: { groupId: string, id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { groupId, id } = params;
    
    // Dapatkan group meeting dengan user info
    const meetings = await db.select({
      meeting: groupMeeting,
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(groupMeeting)
    .innerJoin(user, eq(groupMeeting.createdBy, user.id))
    .where(
      and(
        eq(groupMeeting.groupId, groupId),
        eq(groupMeeting.id, id)
      )
    );
    
    if (meetings.length === 0) {
      return NextResponse.json(
        { error: 'Group meeting not found' },
        { status: 404 }
      );
    }
    
    const meeting = meetings[0];
    
    return NextResponse.json({
      ...meeting.meeting,
      user: meeting.user
    });
  } catch (error) {
    console.error('Error fetching group meeting:', error);
    return NextResponse.json(
      { error: 'Failed to fetch group meeting' },
      { status: 500 }
    );
  }
}

// PUT /api/groups/[groupId]/meetings/[id] - Memperbarui group meeting berdasarkan ID
export async function PUT(request: Request, { params }: { params: { groupId: string, id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { groupId, id } = params;
    const body = await request.json();
    
    // Dapatkan group meeting yang ada
    const existingMeetings = await db.select().from(groupMeeting).where(eq(groupMeeting.id, id));
    
    if (existingMeetings.length === 0) {
      return NextResponse.json(
        { error: 'Group meeting not found' },
        { status: 404 }
      );
    }
    
    const existingMeeting = existingMeetings[0];
    
    // Periksa apakah user adalah creator meeting, leader group, atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isCreator = existingMeeting.createdBy === authResult.user.id;
    
    // Dapatkan role user dalam group
    const userMemberships = await db.select().from(groupMember).where(
      and(
        eq(groupMember.groupId, groupId),
        eq(groupMember.userId, authResult.user.id)
      )
    );
    
    const isLeader = userMemberships.length > 0 && userMemberships[0].role === 'leader';
    
    if (!isAdminUser && !isCreator && !isLeader) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Jangan izinkan perubahan groupId atau createdBy
    const { groupId: gid, createdBy, ...updateData } = body;
    
    // Konversi tanggal ke objek Date jika diperlukan
    if (updateData.meetingDate) {
      updateData.meetingDate = new Date(updateData.meetingDate);
    }
    
    if (updateData.startTime) {
      updateData.startTime = new Date(updateData.startTime);
    }
    
    if (updateData.endTime) {
      updateData.endTime = new Date(updateData.endTime);
    }
    
    const updatedMeeting = await db.update(groupMeeting)
      .set(updateData)
      .where(eq(groupMeeting.id, id))
      .returning();
    
    return NextResponse.json(updatedMeeting[0]);
  } catch (error) {
    console.error('Error updating group meeting:', error);
    return NextResponse.json(
      { error: 'Failed to update group meeting' },
      { status: 500 }
    );
  }
}

// DELETE /api/groups/[groupId]/meetings/[id] - Menghapus group meeting berdasarkan ID
export async function DELETE(request: Request, { params }: { params: { groupId: string, id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { groupId, id } = params;
    
    // Dapatkan group meeting yang ada
    const existingMeetings = await db.select().from(groupMeeting).where(eq(groupMeeting.id, id));
    
    if (existingMeetings.length === 0) {
      return NextResponse.json(
        { error: 'Group meeting not found' },
        { status: 404 }
      );
    }
    
    const existingMeeting = existingMeetings[0];
    
    // Periksa apakah user adalah creator meeting, leader group, atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isCreator = existingMeeting.createdBy === authResult.user.id;
    
    // Dapatkan role user dalam group
    const userMemberships = await db.select().from(groupMember).where(
      and(
        eq(groupMember.groupId, groupId),
        eq(groupMember.userId, authResult.user.id)
      )
    );
    
    const isLeader = userMemberships.length > 0 && userMemberships[0].role === 'leader';
    
    if (!isAdminUser && !isCreator && !isLeader) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Hapus group meeting
    const deletedMeeting = await db.delete(groupMeeting).where(eq(groupMeeting.id, id)).returning();
    
    return NextResponse.json({ message: 'Group meeting deleted successfully' });
  } catch (error) {
    console.error('Error deleting group meeting:', error);
    return NextResponse.json(
      { error: 'Failed to delete group meeting' },
      { status: 500 }
    );
  }
}