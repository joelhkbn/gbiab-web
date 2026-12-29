import { NextResponse } from 'next/server';
import { db } from '@/db';
import { eventAttendance, event, eventRegistration } from '@/db/schema/events';
import { user } from '@/db/schema/auth';
import { eq, and } from 'drizzle-orm';
import { isServant } from '@/lib/middleware';

// POST /api/attendance/checkin - Check-in user ke event menggunakan QR code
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
        eq(eventAttendance.userId, userId)
      )
    );
    
    let attendanceRecord;
    
    if (existingAttendance.length > 0) {
      // Jika sudah ada record, update untuk check-in
      attendanceRecord = await db.update(eventAttendance).set({
        isCheckedIn: true,
        checkedInAt: new Date()
      }).where(
        and(
          eq(eventAttendance.eventId, eventId),
          eq(eventAttendance.userId, userId)
        )
      ).returning();
    } else {
      // Jika belum ada record, buat baru
      attendanceRecord = await db.insert(eventAttendance).values({
        eventId,
        userId,
        isCheckedIn: true,
        checkedInAt: new Date()
      }).returning();
    }
    
    return NextResponse.json(attendanceRecord[0], { status: 200 });
  } catch (error) {
    console.error('Error checking in user:', error);
    return NextResponse.json(
      { error: 'Failed to check in user' },
      { status: 500 }
    );
  }
}

// PUT /api/attendance/checkout - Check-out user dari event
export async function PUT(request: Request) {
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
    
    // Cek apakah user sudah check-in
    const existingAttendance = await db.select().from(eventAttendance).where(
      and(
        eq(eventAttendance.eventId, eventId),
        eq(eventAttendance.userId, userId),
        eq(eventAttendance.isCheckedIn, true)
      )
    );
    
    if (existingAttendance.length === 0) {
      return NextResponse.json(
        { error: 'User is not checked in for this event' },
        { status: 400 }
      );
    }
    
    // Update untuk check-out
    const attendanceRecord = await db.update(eventAttendance).set({
      isCheckedIn: false,
      checkedOutAt: new Date()
    }).where(
      and(
        eq(eventAttendance.eventId, eventId),
        eq(eventAttendance.userId, userId)
      )
    ).returning();
    
    return NextResponse.json(attendanceRecord[0], { status: 200 });
  } catch (error) {
    console.error('Error checking out user:', error);
    return NextResponse.json(
      { error: 'Failed to check out user' },
      { status: 500 }
    );
  }
}