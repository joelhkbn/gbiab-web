import { NextResponse } from 'next/server';
import { db } from '@/db';
import { ministry } from '@/db/schema/ministries';
import { eq } from 'drizzle-orm';

// GET /api/ministries - Mendapatkan semua ministries
export async function GET() {
  try {
    const ministries = await db.select().from(ministry);
    return NextResponse.json(ministries);
  } catch (error) {
    console.error('Error fetching ministries:', error);
    return NextResponse.json(
      { error: 'Failed to fetch ministries' },
      { status: 500 }
    );
  }
}

// POST /api/ministries - Membuat ministry baru
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const newMinistry = await db.insert(ministry).values(body).returning();
    return NextResponse.json(newMinistry[0], { status: 201 });
  } catch (error) {
    console.error('Error creating ministry:', error);
    return NextResponse.json(
      { error: 'Failed to create ministry' },
      { status: 500 }
    );
  }
}

// GET /api/ministries/[id] - Mendapatkan ministry berdasarkan ID
export async function GET_BY_ID(request: Request, { params }: { params: { id: string } }) {
  try {
    const { id } = params;
    const ministries = await db.select().from(ministry).where(eq(ministry.id, id));
    
    if (ministries.length === 0) {
      return NextResponse.json(
        { error: 'Ministry not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json(ministries[0]);
  } catch (error) {
    console.error('Error fetching ministry:', error);
    return NextResponse.json(
      { error: 'Failed to fetch ministry' },
      { status: 500 }
    );
  }
}

// PUT /api/ministries/[id] - Memperbarui ministry berdasarkan ID
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    const { id } = params;
    const body = await request.json();
    
    const updatedMinistry = await db.update(ministry).set(body).where(eq(ministry.id, id)).returning();
    
    if (updatedMinistry.length === 0) {
      return NextResponse.json(
        { error: 'Ministry not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json(updatedMinistry[0]);
  } catch (error) {
    console.error('Error updating ministry:', error);
    return NextResponse.json(
      { error: 'Failed to update ministry' },
      { status: 500 }
    );
  }
}

// DELETE /api/ministries/[id] - Menghapus ministry berdasarkan ID
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const { id } = params;
    
    const deletedMinistry = await db.delete(ministry).where(eq(ministry.id, id)).returning();
    
    if (deletedMinistry.length === 0) {
      return NextResponse.json(
        { error: 'Ministry not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json({ message: 'Ministry deleted successfully' });
  } catch (error) {
    console.error('Error deleting ministry:', error);
    return NextResponse.json(
      { error: 'Failed to delete ministry' },
      { status: 500 }
    );
  }
}