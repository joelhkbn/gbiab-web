import { NextResponse } from 'next/server';
import { db } from '@/db';
import { smallGroup, groupMember, groupMeeting } from '@/db/schema/groups';
import { user } from '@/db/schema/auth';
import { count, eq, and, sql, desc } from 'drizzle-orm';
import { isAuthenticated } from '@/lib/middleware';

// GET /api/dashboard/groups - Mendapatkan data ringkasan untuk dashboard small groups
export async function GET(request: Request) {
  try {
    // Cek autentikasi
    const authResult = await isAuthenticated(request);
    if (authResult instanceof NextResponse) {
      return authResult;
    }
    
    // Hitung total small groups
    const totalGroupsResult = await db.select({ count: count() }).from(smallGroup);
    const totalGroups = totalGroupsResult[0].count;
    
    // Hitung total active small groups
    const activeGroupsResult = await db.select({ count: count() }).from(smallGroup).where(eq(smallGroup.isActive, true));
    const activeGroups = activeGroupsResult[0].count;
    
    // Hitung total group members
    const totalMembersResult = await db.select({ count: count() }).from(groupMember);
    const totalMembers = totalMembersResult[0].count;
    
    // Hitung total active group members
    const activeMembersResult = await db.select({ count: count() }).from(groupMember).where(eq(groupMember.isActive, true));
    const activeMembers = activeMembersResult[0].count;
    
    // Hitung total group meetings
    const totalMeetingsResult = await db.select({ count: count() }).from(groupMeeting);
    const totalMeetings = totalMeetingsResult[0].count;
    
    // Dapatkan 5 small groups terbaru yang active
    const recentGroups = await db.select({
      group: smallGroup,
      user: {
        id: user.id,
        name: user.name,
      }
    })
    .from(smallGroup)
    .innerJoin(user, eq(smallGroup.createdBy, user.id))
    .where(eq(smallGroup.isActive, true))
    .orderBy(desc(smallGroup.createdAt))
    .limit(5);
    
    // Dapatkan 5 group meetings terbaru
    const recentMeetings = await db.select({
      meeting: groupMeeting,
      group: {
        id: smallGroup.id,
        name: smallGroup.name,
      }
    })
    .from(groupMeeting)
    .innerJoin(smallGroup, eq(groupMeeting.groupId, smallGroup.id))
    .orderBy(desc(groupMeeting.meetingDate))
    .limit(5);
    
    // Data ringkasan untuk dashboard groups
    const dashboardData = {
      groups: {
        total: totalGroups,
        active: activeGroups,
        recent: recentGroups.map(g => ({
          ...g.group,
          user: g.user
        }))
      },
      members: {
        total: totalMembers,
        active: activeMembers,
      },
      meetings: {
        total: totalMeetings,
        recent: recentMeetings.map(m => ({
          ...m.meeting,
          group: m.group
        }))
      },
    };
    
    return NextResponse.json(dashboardData);
  } catch (error) {
    console.error('Error fetching groups dashboard data:', error);
    return NextResponse.json(
      { error: 'Failed to fetch groups dashboard data' },
      { status: 500 }
    );
  }
}