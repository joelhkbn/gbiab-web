import { NextResponse } from 'next/server';
import { db } from '@/db';
import { event } from '@/db/schema/events';
import { user } from '@/db/schema/auth';
import { eq, and, sql, desc, asc } from 'drizzle-orm';
import { isAuthenticated, isServant } from '@/lib/middleware';

// GET /api/events - Mendapatkan events dengan filter dan pagination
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
    const isPublic = url.searchParams.get('isPublic');
    const search = url.searchParams.get('search');
    const sortBy = url.searchParams.get('sortBy') || 'createdAt';
    const sortOrder = url.searchParams.get('sortOrder') || 'desc';
    
    // Bangun kondisi where
    const conditions = [];
    
    if (isActive !== null) {
      conditions.push(eq(event.isActive, isActive === 'true'));
    }
    
    if (isPublic !== null) {
      conditions.push(eq(event.isPublic, isPublic === 'true'));
    }
    
    if (search) {
      conditions.push(
        sql`(${event.title} ILIKE ${'%' + search + '%'} OR ${event.description} ILIKE ${'%' + search + '%'})`
      );
    }
    
    // Bangun query dengan filter
    let query = db.select().from(event);
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    
    // Tambahkan sorting
    if (sortBy && sortOrder) {
      const sortColumn = event[sortBy as keyof typeof event];
      if (sortColumn) {
        query = query.orderBy(sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn));
      }
    } else {
      query = query.orderBy(desc(event.createdAt));
    }
    
    // Tambahkan pagination
    const events = await query.limit(limit).offset(offset);
    
    // Hitung total events yang sesuai filter
    let countQuery = db.select({ count: sql<number>`count(*)` }).from(event);
    if (conditions.length > 0) {
      countQuery = countQuery.where(and(...conditions));
    }
    const totalCountResult = await countQuery;
    const totalCount = Number(totalCountResult[0].count);
    
    return NextResponse.json({
      events,
      pagination: {
        page,
        limit,
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching events:', error);
    return NextResponse.json(
      { error: 'Failed to fetch events' },
      { status: 500 }
    );
  }
}

// POST /api/events - Membuat event baru
export async function POST(request: Request) {
  try {
    // Cek autentikasi dan role servant/admin
    const authResult = await isServant(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const body = await request.json();
    
    // Tambahkan createdBy dari user yang login
    const newEvent = await db.insert(event).values({
      ...body,
      createdBy: authResult.user.id
    }).returning();
    
    return NextResponse.json(newEvent[0], { status: 201 });
  } catch (error) {
    console.error('Error creating event:', error);
    return NextResponse.json(
      { error: 'Failed to create event' },
      { status: 500 }
    );
  }
}

// GET /api/events/[id] - Mendapatkan event berdasarkan ID
export async function GET_BY_ID(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    const events = await db.select().from(event).where(eq(event.id, id));
    
    if (events.length === 0) {
      return NextResponse.json(
        { error: 'Event not found' },
        { status: 404 }
      );
    }
    
    // Dapatkan informasi creator
    const creators = await db.select().from(user).where(eq(user.id, events[0].createdBy));
    const creator = creators.length > 0 ? creators[0] : null;
    
    return NextResponse.json({
      ...events[0],
      creator
    });
  } catch (error) {
    console.error('Error fetching event:', error);
    return NextResponse.json(
      { error: 'Failed to fetch event' },
      { status: 500 }
    );
  }
}

// PUT /api/events/[id] - Memperbarui event berdasarkan ID
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi dan role servant/admin
    const authResult = await isServant(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    const body = await request.json();
    
    // Jangan izinkan perubahan createdBy
    const { createdBy, ...updateData } = body;
    
    const updatedEvent = await db.update(event).set(updateData).where(eq(event.id, id)).returning();
    
    if (updatedEvent.length === 0) {
      return NextResponse.json(
        { error: 'Event not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json(updatedEvent[0]);
  } catch (error) {
    console.error('Error updating event:', error);
    return NextResponse.json(
      { error: 'Failed to update event' },
      { status: 500 }
    );
  }
}

// DELETE /api/events/[id] - Menghapus event berdasarkan ID
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    // Cek autentikasi dan role servant/admin
    const authResult = await isServant(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    const { id } = params;
    
    const deletedEvent = await db.delete(event).where(eq(event.id, id)).returning();
    
    if (deletedEvent.length === 0) {
      return NextResponse.json(
        { error: 'Event not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json({ message: 'Event deleted successfully' });
  } catch (error) {
    console.error('Error deleting event:', error);
    return NextResponse.json(
      { error: 'Failed to delete event' },
      { status: 500 }
    );
  }
}