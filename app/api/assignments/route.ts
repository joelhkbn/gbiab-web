import { NextResponse } from 'next/server';
import { db } from '@/db';
import { assignment } from '@/db/schema/schedules';
import { eq } from 'drizzle-orm';

// GET /api/assignments - Mendapatkan semua assignments
export async function GET() {
  try {
    const assignments = await db.select().from(assignment);
    return NextResponse.json(assignments);
  } catch (error) {
    console.error('Error fetching assignments:', error);
    return NextResponse.json(
      { error: 'Failed to fetch assignments' },
      { status: 500 }
    );
  }
}

// POST /api/assignments - Membuat assignment baru
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const newAssignment = await db.insert(assignment).values(body).returning();
    return NextResponse.json(newAssignment[0], { status: 201 });
  } catch (error) {
    console.error('Error creating assignment:', error);
    return NextResponse.json(
      { error: 'Failed to create assignment' },
      { status: 500 }
    );
  }
}

// GET /api/assignments/[id] - Mendapatkan assignment berdasarkan ID
export async function GET_BY_ID(request: Request, { params }: { params: { id: string } }) {
  try {
    const { id } = params;
    const assignments = await db.select().from(assignment).where(eq(assignment.id, id));
    
    if (assignments.length === 0) {
      return NextResponse.json(
        { error: 'Assignment not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json(assignments[0]);
  } catch (error) {
    console.error('Error fetching assignment:', error);
    return NextResponse.json(
      { error: 'Failed to fetch assignment' },
      { status: 500 }
    );
  }
}

// PUT /api/assignments/[id] - Memperbarui assignment berdasarkan ID
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    const { id } = params;
    const body = await request.json();
    
    const updatedAssignment = await db.update(assignment).set(body).where(eq(assignment.id, id)).returning();
    
    if (updatedAssignment.length === 0) {
      return NextResponse.json(
        { error: 'Assignment not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json(updatedAssignment[0]);
  } catch (error) {
    console.error('Error updating assignment:', error);
    return NextResponse.json(
      { error: 'Failed to update assignment' },
      { status: 500 }
    );
  }
}

// DELETE /api/assignments/[id] - Menghapus assignment berdasarkan ID
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const { id } = params;
    
    const deletedAssignment = await db.delete(assignment).where(eq(assignment.id, id)).returning();
    
    if (deletedAssignment.length === 0) {
      return NextResponse.json(
        { error: 'Assignment not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json({ message: 'Assignment deleted successfully' });
  } catch (error) {
    console.error('Error deleting assignment:', error);
    return NextResponse.json(
      { error: 'Failed to delete assignment' },
      { status: 500 }
    );
  }
}