import { NextResponse } from 'next/server';
import { db } from '@/db';
import { smallGroup, groupMember } from '@/db/schema/groups';
import { user } from '@/db/schema/auth';
import { eq, and, sql, desc, asc, count, inArray } from 'drizzle-orm';
import { isAuthenticated, isAdmin } from '@/lib/middleware';

// GET /api/groups - Mendapatkan small groups dengan filter dan pagination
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
    
    const isActive = url.searchParams.get('isActive');
    const createdBy = url.searchParams.get('createdBy');
    const search = url.searchParams.get('search');
    const sortBy = url.searchParams.get('sortBy') || 'createdAt';
    const sortOrder = url.searchParams.get('sortOrder') || 'desc';
    
    // Bangun kondisi where
    const conditions = [];
    
    if (isActive !== null) {
      conditions.push(eq(smallGroup.isActive, isActive === 'true'));
    }
    
    if (createdBy) {
      conditions.push(eq(smallGroup.createdBy, createdBy));
    }
    
    if (search) {
      conditions.push(
        sql`(${smallGroup.name} ILIKE ${'%' + search + '%'} OR ${smallGroup.description} ILIKE ${'%' + search + '%'})`
      );
    }
    
    // Bangun query dengan filter
    let query = db.select({
      group: smallGroup,
      user: {
        id: user.id,
        name: user.name,
      },
      memberCount: count(groupMember.id)
    })
    .from(smallGroup)
    .innerJoin(user, eq(smallGroup.createdBy, user.id))
    .leftJoin(groupMember, eq(smallGroup.id, groupMember.groupId))
    .groupBy(smallGroup.id, user.id);
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    
    // Tambahkan sorting
    if (sortBy && sortOrder) {
      const sortColumn = smallGroup[sortBy as keyof typeof smallGroup];
      if (sortColumn) {
        query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));
      }
    } else {
      query = query.orderBy(desc(smallGroup.createdAt));
    }
    
    // Tambahkan pagination
    const groups = await query.limit(limit).offset(offset);
    
    // Hitung total groups yang sesuai filter
    let countQuery = db.select({ count: count() })
      .from(smallGroup)
      .innerJoin(user, eq(smallGroup.createdBy, user.id));
      
    if (conditions.length > 0) {
      countQuery = countQuery.where(and(...conditions));
    }
    const totalCountResult = await countQuery;
    const totalCount = Number(totalCountResult[0].count);
    
    return NextResponse.json({
      groups: groups.map(g => ({
        ...g.group,
        user: g.user,
        memberCount: Number(g.memberCount)
      })),
      pagination: {
        page,
        limit,
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching groups:', error);
    return NextResponse.json(
      { error: 'Failed to fetch groups' },
      { status: 500 }
    );
  }
}

// POST /api/groups - Membuat small group baru
export async function POST(request: Request) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const body = await request.json();
    const { name, description, meetingDay, meetingTime, meetingLocation, maxMembers } = body;
    
    // Buat small group baru
    const newGroup = await db.insert(smallGroup).values({
      name,
      description,
      meetingDay,
      meetingTime,
      meetingLocation,
      maxMembers,
      createdBy: authResult.user.id,
      isActive: true
    }).returning();
    
    // Tambahkan creator sebagai leader group
    await db.insert(groupMember).values({
      groupId: newGroup[0].id,
      userId: authResult.user.id,
      role: 'leader',
      isActive: true,
      joinedAt: new Date()
    });
    
    return NextResponse.json(newGroup[0], { status: 201 });
  } catch (error) {
    console.error('Error creating group:', error);
    return NextResponse.json(
      { error: 'Failed to create group' },
      { status: 500 }
    );
  }
}

// GET /api/groups/[id] - Mendapatkan small group berdasarkan ID
export async function GET_BY_ID(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Dapatkan group dengan user info dan jumlah anggota
    const groups = await db.select({
      group: smallGroup,
      user: {
        id: user.id,
        name: user.name,
      },
      memberCount: count(groupMember.id)
    })
    .from(smallGroup)
    .innerJoin(user, eq(smallGroup.createdBy, user.id))
    .leftJoin(groupMember, eq(smallGroup.id, groupMember.groupId))
    .where(eq(smallGroup.id, id))
    .groupBy(smallGroup.id, user.id);
    
    if (groups.length === 0) {
      return NextResponse.json(
        { error: 'Group not found' },
        { status: 404 }
      );
    }
    
    const groupData = groups[0];
    
    return NextResponse.json({
      ...groupData.group,
      user: groupData.user,
      memberCount: Number(groupData.memberCount)
    });
  } catch (error) {
    console.error('Error fetching group:', error);
    return NextResponse.json(
      { error: 'Failed to fetch group' },
      { status: 500 }
    );
  }
}

// PUT /api/groups/[id] - Memperbarui small group berdasarkan ID
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    const body = await request.json();
    
    // Dapatkan group yang ada
    const existingGroups = await db.select().from(smallGroup).where(eq(smallGroup.id, id));
    
    if (existingGroups.length === 0) {
      return NextResponse.json(
        { error: 'Group not found' },
        { status: 404 }
      );
    }
    
    const existingGroup = existingGroups[0];
    
    // Periksa apakah user adalah creator group atau admin
    const userRoles = authResult.user.roles || [];
    const isAdminUser = userRoles.some((role: any) => role.name === 'admin');
    const isCreator = existingGroup.createdBy === authResult.user.id;
    
    if (!isAdminUser && !isCreator) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }
    
    // Jangan izinkan perubahan createdBy
    const { createdBy, ...updateData } = body;
    
    const updatedGroup = await db.update(smallGroup)
      .set(updateData)
      .where(eq(smallGroup.id, id))
      .returning();
    
    return NextResponse.json(updatedGroup[0]);
  } catch (error) {
    console.error('Error updating group:', error);
    return NextResponse.json(
      { error: 'Failed to update group' },
      { status: 500 }
    );
  }
}

// DELETE /api/groups/[id] - Menghapus small group berdasarkan ID
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi dan role admin
    const authResult = await isAdmin(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Hapus group members terlebih dahulu
    await db.delete(groupMember).where(eq(groupMember.groupId, id));
    
    // Hapus group
    const deletedGroup = await db.delete(smallGroup).where(eq(smallGroup.id, id)).returning();
    
    if (deletedGroup.length === 0) {
      return NextResponse.json(
        { error: 'Group not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json({ message: 'Group deleted successfully' });
  } catch (error) {
    console.error('Error deleting group:', error);
    return NextResponse.json(
      { error: 'Failed to delete group' },
      { status: 500 }
    );
  }
}