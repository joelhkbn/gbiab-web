import { NextResponse } from 'next/server';
import { db } from '@/db';
import { eventRegistration, event } from '@/db/schema/events';
import { user } from '@/db/schema/auth';
import { eq, and, sql, desc, asc, count } from 'drizzle-orm';
import { isAuthenticated, isServant } from '@/lib/middleware';

// GET /api/registrations - Mendapatkan event registrations dengan filter dan pagination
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
    const status = url.searchParams.get('status');
    const search = url.searchParams.get('search');
    const sortBy = url.searchParams.get('sortBy') || 'registeredAt';
    const sortOrder = url.searchParams.get('sortOrder') || 'desc';
    
    // Bangun kondisi where
    const conditions = [];
    
    // Hanya admin/servant yang bisa melihat semua registrations
    // User biasa hanya bisa melihat registrations milik mereka sendiri
    const userRoles = authResult.user.roles || [];
    const isAuthorized = userRoles.some((role: any) => 
      ['admin', 'leader', 'servant'].includes(role.name)
    );
    
    if (!isAuthorized && userId !== authResult.user.id) {
      conditions.push(eq(eventRegistration.userId, authResult.user.id));
    } else if (userId) {
      conditions.push(eq(eventRegistration.userId, userId));
    }
    
    if (eventId) {
      conditions.push(eq(eventRegistration.eventId, eventId));
    }
    
    if (status) {
      conditions.push(eq(eventRegistration.status, status));
    }
    
    if (search) {
      conditions.push(
        sql`(${user.name} ILIKE ${'%' + search + '%'} OR ${event.title} ILIKE ${'%' + search + '%'})`
      );
    }
    
    // Bangun query dengan filter
    let query = db.select({
      registration: eventRegistration,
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
    .from(eventRegistration)
    .innerJoin(user, eq(eventRegistration.userId, user.id))
    .innerJoin(event, eq(eventRegistration.eventId, event.id));
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    
    // Tambahkan sorting
    if (sortBy && sortOrder) {
      const sortColumn = eventRegistration[sortBy as keyof typeof eventRegistration];
      if (sortColumn) {
        query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));
      }
    } else {
      query = query.orderBy(desc(eventRegistration.registeredAt));
    }
    
    // Tambahkan pagination
    const registrations = await query.limit(limit).offset(offset);
    
    // Hitung total registrations yang sesuai filter
    let countQuery = db.select({ count: count() })
      .from(eventRegistration)
      .innerJoin(user, eq(eventRegistration.userId, user.id))
      .innerJoin(event, eq(eventRegistration.eventId, event.id));
      
    if (conditions.length > 0) {
      countQuery = countQuery.where(and(...conditions));
    }
    const totalCountResult = await countQuery;
    const totalCount = Number(totalCountResult[0].count);
    
    return NextResponse.json({
      registrations: registrations.map(r => ({
        ...r.registration,
        user: r.user,
        event: r.event
      })),
      pagination: {
        page,
        limit,
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching registrations:', error);
    return NextResponse.json(
      { error: 'Failed to fetch registrations' },
      { status: 500 }
    );
  }
}

// POST /api/registrations - Membuat event registration baru
export async function POST(request: Request) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const body = await request.json();
    const { eventId, notes } = body;
    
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
    
    const eventDetail = events[0];
    
    // Cek apakah sudah terdaftar
    const existingRegistrations = await db.select().from(eventRegistration).where(
      and(
        eq(eventRegistration.eventId, eventId),
        eq(eventRegistration.userId, authResult.user.id)
      )
    );
    
    if (existingRegistrations.length > 0) {
      return NextResponse.json(
        { error: 'Already registered for this event' },
        { status: 400 }
      );
    }
    
    // Buat registration baru
    const newRegistration = await db.insert(eventRegistration).values({
      eventId,
      userId: authResult.user.id,
      notes,
      status: 'pending' // Default status
    }).returning();
    
    return NextResponse.json(newRegistration[0], { status: 201 });
  } catch (error) {
    console.error('Error creating registration:', error);
    return NextResponse.json(
      { error: 'Failed to create registration' },
      { status: 500 }
    );
  }
}

// GET /api/registrations/[id] - Mendapatkan event registration berdasarkan ID
export async function GET_BY_ID(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Hanya admin/servant atau owner yang bisa melihat detail registration
    const userRoles = authResult.user.roles || [];
    const isAuthorized = userRoles.some((role: any) => 
      ['admin', 'leader', 'servant'].includes(role.name)
    );
    
    const conditions = [eq(eventRegistration.id, id)];
    
    if (!isAuthorized) {
      conditions.push(eq(eventRegistration.userId, authResult.user.id));
    }
    
    const registrations = await db.select({
      registration: eventRegistration,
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
    .from(eventRegistration)
    .innerJoin(user, eq(eventRegistration.userId, user.id))
    .innerJoin(event, eq(eventRegistration.eventId, event.id))
    .where(and(...conditions));
    
    if (registrations.length === 0) {
      return NextResponse.json(
        { error: 'Registration not found or access denied' },
        { status: 404 }
      );
    }
    
    const registration = registrations[0];
    
    return NextResponse.json({
      ...registration.registration,
      user: registration.user,
      event: registration.event
    });
  } catch (error) {
    console.error('Error fetching registration:', error);
    return NextResponse.json(
      { error: 'Failed to fetch registration' },
      { status: 500 }
    );
  }
}

// PUT /api/registrations/[id] - Memperbarui event registration berdasarkan ID
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    const body = await request.json();
    const { status, notes } = body;
    
    // Hanya admin/servant yang bisa mengubah status
    // User biasa hanya bisa mengubah notes
    const userRoles = authResult.user.roles || [];
    const isAuthorized = userRoles.some((role: any) => 
      ['admin', 'leader', 'servant'].includes(role.name)
    );
    
    // Bangun data yang akan diupdate
    const updateData: any = {};
    if (notes !== undefined) {
      updateData.notes = notes;
    }
    
    if (isAuthorized && status !== undefined) {
      updateData.status = status;
    }
    
    // Pastikan user hanya bisa mengupdate registration milik mereka sendiri
    const conditions = [eq(eventRegistration.id, id)];
    
    if (!isAuthorized) {
      conditions.push(eq(eventRegistration.userId, authResult.user.id));
    }
    
    const updatedRegistration = await db.update(eventRegistration)
      .set(updateData)
      .where(and(...conditions))
      .returning();
    
    if (updatedRegistration.length === 0) {
      return NextResponse.json(
        { error: 'Registration not found or access denied' },
        { status: 404 }
      );
    }
    
    return NextResponse.json(updatedRegistration[0]);
  } catch (error) {
    console.error('Error updating registration:', error);
    return NextResponse.json(
      { error: 'Failed to update registration' },
      { status: 500 }
    );
  }
}

// DELETE /api/registrations/[id] - Menghapus event registration berdasarkan ID
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    // Hanya admin/servant atau owner yang bisa menghapus registration
    const userRoles = authResult.user.roles || [];
    const isAuthorized = userRoles.some((role: any) => 
      ['admin', 'leader', 'servant'].includes(role.name)
    );
    
    const conditions = [eq(eventRegistration.id, id)];
    
    if (!isAuthorized) {
      conditions.push(eq(eventRegistration.userId, authResult.user.id));
    }
    
    const deletedRegistration = await db.delete(eventRegistration)
      .where(and(...conditions))
      .returning();
    
    if (deletedRegistration.length === 0) {
      return NextResponse.json(
        { error: 'Registration not found or access denied' },
        { status: 404 }
      );
    }
    
    return NextResponse.json({ message: 'Registration deleted successfully' });
  } catch (error) {
    console.error('Error deleting registration:', error);
    return NextResponse.json(
      { error: 'Failed to delete registration' },
      { status: 500 }
    );
  }
}