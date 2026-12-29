import { NextResponse } from 'next/server';
import { db } from '@/db';
import { smallGroup, groupMember } from '@/db/schema/groups';
import { user } from '@/db/schema/auth';
import { eq, and, sql, desc, asc, count, inArray } from 'drizzle-orm';
import { isAuthenticated, isAdmin } from '@/lib/middleware';

// GET /api/groups/[groupId]/members - Mendapatkan group members dengan filter dan pagination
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
    
    const isActive = url.searchParams.get('isActive');
    const role = url.searchParams.get('role');
    const search = url.searchParams.get('search');
    const sortBy = url.searchParams.get('sortBy') || 'joinedAt';
    const sortOrder = url.searchParams.get('sortOrder') || 'desc';
    
    // Bangun kondisi where
    const conditions = [eq(groupMember.groupId, groupId)];
    
    // Dapatkan group untuk memeriksa akses
    const groups = await db.select().from(smallGroup).where(eq(smallGroup.id, groupId));
    
    if (groups.length === 0) {
      return NextResponse.json(
        { error: 'Group not found' },
        { status: 404 }
      );
    }
    
    if (isActive !== null) {
      conditions.push(eq(groupMember.isActive, isActive === 'true'));
    }
    
    if (role) {
      conditions.push(eq(groupMember.role, role));
    }
    
    if (search) {
      conditions.push(
        sql`(${user.name} ILIKE ${'%' + search + '%'})`
      );
    }
    
    // Bangun query dengan filter
    let query = db.select({
      member: groupMember,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      }
    })
    .from(groupMember)
    .innerJoin(user, eq(groupMember.userId, user.id))
    .where(and(...conditions));
    
    // Tambahkan sorting
    if (sortBy && sortOrder) {
      const sortColumn = groupMember[sortBy as keyof typeof groupMember];
      if (sortColumn) {
        query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));
      }
    } else {
      query = query.orderBy(desc(groupMember.joinedAt));
    }
    
    // Tambahkan pagination
    const members = await query.limit(limit).offset(offset);
    
    // Hitung total members yang sesuai filter
    let countQuery = db.select({ count: count() })
      .from(groupMember)
      .innerJoin(user, eq(groupMember.userId, user.id))
      .where(and(...conditions));
      
    const totalCountResult = await countQuery;
    const totalCount = Number(totalCountResult[0].count);
    
    return NextResponse.json({
      members: members.map(m => ({
        ...m.member,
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
    console.error('Error fetching group members:', error);
    return NextResponse.json(
      { error: 'Failed to fetch group members' },
      { status: 500 }
    );
  }
}

// POST /api/groups/[groupId]/members - Menambahkan member ke group
export async function POST(request: Request, { params }: { params: { groupId: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { groupId } = params;
    const body = await request.json();
    const { userId, role } = body;
    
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
    
    if (!isAdminUser && !isCreator && !isLeader) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Cek apakah user sudah menjadi member
    const existingMembers = await db.select().from(groupMember).where(
      and(
        eq(groupMember.groupId, groupId),
        eq(groupMember.userId, userId)
      )
    );
    
    if (existingMembers.length > 0) {
      return NextResponse.json(
        { error: 'User is already a member of this group' },
        { status: 400 }
      );
    }
    
    // Tambahkan member ke group
    const newMember = await db.insert(groupMember).values({
      groupId,
      userId,
      role: role || 'member',
      isActive: true,
      joinedAt: new Date()
    }).returning();
    
    return NextResponse.json(newMember[0], { status: 201 });
  } catch (error) {
    console.error('Error adding member to group:', error);
    return NextResponse.json(
      { error: 'Failed to add member to group' },
      { status: 500 }
    );
  }
}

// GET /api/groups/[groupId]/members/[id] - Mendapatkan group member berdasarkan ID
export async function GET_BY_ID(request: Request, { params }: { params: { groupId: string, id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { groupId, id } = params;
    
    // Dapatkan group member dengan user info
    const members = await db.select({
      member: groupMember,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      }
    })
    .from(groupMember)
    .innerJoin(user, eq(groupMember.userId, user.id))
    .where(
      and(
        eq(groupMember.groupId, groupId),
        eq(groupMember.id, id)
      )
    );
    
    if (members.length === 0) {
      return NextResponse.json(
        { error: 'Group member not found' },
        { status: 404 }
      );
    }
    
    const member = members[0];
    
    return NextResponse.json({
      ...member.member,
      user: member.user
    });
  } catch (error) {
    console.error('Error fetching group member:', error);
    return NextResponse.json(
      { error: 'Failed to fetch group member' },
      { status: 500 }
    );
  }
}

// PUT /api/groups/[groupId]/members/[id] - Memperbarui group member berdasarkan ID
export async function PUT(request: Request, { params }: { params: { groupId: string, id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { groupId, id } = params;
    const body = await request.json();
    
    // Dapatkan group member yang ada
    const existingMembers = await db.select().from(groupMember).where(eq(groupMember.id, id));
    
    if (existingMembers.length === 0) {
      return NextResponse.json(
        { error: 'Group member not found' },
        { status: 404 }
      );
    }
    
    const existingMember = existingMembers[0];
    
    // Periksa apakah user adalah creator group, leader, atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isCreator = existingMember.createdBy === authResult.user.id;
    
    // Dapatkan role user dalam group
    const userMemberships = await db.select().from(groupMember).where(
      and(
        eq(groupMember.groupId, groupId),
        eq(groupMember.userId, authResult.user.id)
      )
    );
    
    const isLeader = userMemberships.length > 0 && userMemberships[0].role === 'leader';
    
    // Untuk mengubah role leader, hanya admin yang bisa
    const isUpdatingLeaderRole = body.role === 'leader';
    const canUpdateLeaderRole = isAdminUser;
    
    if (isUpdatingLeaderRole && !canUpdateLeaderRole) {
      return NextResponse.json(
        { error: 'Only admins can assign leader role' },
        { status: 403 }
      );
    }
    
    if (!isAdminUser && !isCreator && !isLeader) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Jangan izinkan perubahan groupId atau userId
    const { groupId: gid, userId, ...updateData } = body;
    
    const updatedMember = await db.update(groupMember)
      .set(updateData)
      .where(eq(groupMember.id, id))
      .returning();
    
    return NextResponse.json(updatedMember[0]);
  } catch (error) {
    console.error('Error updating group member:', error);
    return NextResponse.json(
      { error: 'Failed to update group member' },
      { status: 500 }
    );
  }
}

// DELETE /api/groups/[groupId]/members/[id] - Menghapus group member berdasarkan ID
export async function DELETE(request: Request, { params }: { params: { groupId: string, id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { groupId, id } = params;
    
    // Dapatkan group member yang ada
    const existingMembers = await db.select().from(groupMember).where(eq(groupMember.id, id));
    
    if (existingMembers.length === 0) {
      return NextResponse.json(
        { error: 'Group member not found' },
        { status: 404 }
      );
    }
    
    const existingMember = existingMembers[0];
    
    // Periksa apakah user adalah creator group, leader, atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isCreator = existingMember.createdBy === authResult.user.id;
    
    // Dapatkan role user dalam group
    const userMemberships = await db.select().from(groupMember).where(
      and(
        eq(groupMember.groupId, groupId),
        eq(groupMember.userId, authResult.user.id)
      )
    );
    
    const isLeader = userMemberships.length > 0 && userMemberships[0].role === 'leader';
    
    // Tidak boleh menghapus diri sendiri jika leader, kecuali admin
    const isRemovingSelf = existingMember.userId === authResult.user.id;
    const isRemovingLeader = existingMember.role === 'leader';
    
    if (isRemovingLeader && !isAdminUser) {
      return NextResponse.json(
        { error: 'Only admins can remove leaders' },
        { status: 403 }
      );
    }
    
    if (!isAdminUser && !isCreator && !isLeader && !isRemovingSelf) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Hapus group member
    const deletedMember = await db.delete(groupMember).where(eq(groupMember.id, id)).returning();
    
    return NextResponse.json({ message: 'Group member removed successfully' });
  } catch (error) {
    console.error('Error removing group member:', error);
    return NextResponse.json(
      { error: 'Failed to remove group member' },
      { status: 500 }
    );
  }
}