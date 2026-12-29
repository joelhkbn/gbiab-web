import { InferSelectModel, InferInsertModel } from 'drizzle-orm';
import {
  user,
  role,
  userRole,
  profile,
  ministry,
  team,
  teamMember,
  event,
  eventRegistration,
  eventAttendance,
  schedule,
  shift,
  assignment,
  smallGroup,
  groupMember,
  groupMeeting,
  announcement,
  announcementRecipient,
  notification,
  prayerRequest,
  prayerUpdate,
  donation,
  pledge,
  donationReceipt,
  auditLog
} from '@/db/schema';

// Auth types
export type User = InferSelectModel<typeof user>;
export type NewUser = InferInsertModel<typeof user>;

export type Role = InferSelectModel<typeof role>;
export type NewRole = InferInsertModel<typeof role>;

export type UserRole = InferSelectModel<typeof userRole>;
export type NewUserRole = InferInsertModel<typeof userRole>;

// Profile types
export type Profile = InferSelectModel<typeof profile>;
export type NewProfile = InferInsertModel<typeof profile>;

// Ministry types
export type Ministry = InferSelectModel<typeof ministry>;
export type NewMinistry = InferInsertModel<typeof ministry>;

export type Team = InferSelectModel<typeof team>;
export type NewTeam = InferInsertModel<typeof team>;

export type TeamMember = InferSelectModel<typeof teamMember>;
export type NewTeamMember = InferInsertModel<typeof teamMember>;

// Event types
export type Event = InferSelectModel<typeof event>;
export type NewEvent = InferInsertModel<typeof event>;

export type EventRegistration = InferSelectModel<typeof eventRegistration>;
export type NewEventRegistration = InferInsertModel<typeof eventRegistration>;

export type EventAttendance = InferSelectModel<typeof eventAttendance>;
export type NewEventAttendance = InferInsertModel<typeof eventAttendance>;

// Schedule types
export type Schedule = InferSelectModel<typeof schedule>;
export type NewSchedule = InferInsertModel<typeof schedule>;

export type Shift = InferSelectModel<typeof shift>;
export type NewShift = InferInsertModel<typeof shift>;

export type Assignment = InferSelectModel<typeof assignment>;
export type NewAssignment = InferInsertModel<typeof assignment>;

// Group types
export type SmallGroup = InferSelectModel<typeof smallGroup>;
export type NewSmallGroup = InferInsertModel<typeof smallGroup>;

export type GroupMember = InferSelectModel<typeof groupMember>;
export type NewGroupMember = InferInsertModel<typeof groupMember>;

export type GroupMeeting = InferSelectModel<typeof groupMeeting>;
export type NewGroupMeeting = InferInsertModel<typeof groupMeeting>;

// Announcement types
export type Announcement = InferSelectModel<typeof announcement>;
export type NewAnnouncement = InferInsertModel<typeof announcement>;

export type AnnouncementRecipient = InferSelectModel<typeof announcementRecipient>;
export type NewAnnouncementRecipient = InferInsertModel<typeof announcementRecipient>;

export type Notification = InferSelectModel<typeof notification>;
export type NewNotification = InferInsertModel<typeof notification>;

// Prayer types
export type PrayerRequest = InferSelectModel<typeof prayerRequest>;
export type NewPrayerRequest = InferInsertModel<typeof prayerRequest>;

export type PrayerUpdate = InferSelectModel<typeof prayerUpdate>;
export type NewPrayerUpdate = InferInsertModel<typeof prayerUpdate>;

// Donation types
export type Donation = InferSelectModel<typeof donation>;
export type NewDonation = InferInsertModel<typeof donation>;

export type Pledge = InferSelectModel<typeof pledge>;
export type NewPledge = InferInsertModel<typeof pledge>;

export type DonationReceipt = InferSelectModel<typeof donationReceipt>;
export type NewDonationReceipt = InferInsertModel<typeof donationReceipt>;

// Audit types
export type AuditLog = InferSelectModel<typeof auditLog>;
export type NewAuditLog = InferInsertModel<typeof auditLog>;