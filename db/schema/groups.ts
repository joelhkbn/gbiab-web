import { pgTable, text, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import { user } from "./auth";

// Small groups table
export const smallGroup = pgTable("small_group", {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    meetingDay: text("meeting_day"),
    meetingTime: text("meeting_time"),
    meetingLocation: text("meeting_location"),
    maxMembers: integer("max_members"),
    isActive: boolean("is_active").default(true),
    createdBy: text("created_by")
        .notNull()
        .references(() => user.id),
    createdAt: timestamp("created_at")
        .$defaultFn(() => new Date())
        .notNull(),
    updatedAt: timestamp("updated_at")
        .$defaultFn(() => new Date())
        .notNull(),
});

// Group members table
export const groupMember = pgTable("group_member", {
    id: text("id").primaryKey(),
    groupId: text("group_id")
        .notNull()
        .references(() => smallGroup.id, { onDelete: "cascade" }),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["member", "leader", "coleader"] })
        .default("member"),
    joinedAt: timestamp("joined_at")
        .$defaultFn(() => new Date())
        .notNull(),
    leftAt: timestamp("left_at"),
    isActive: boolean("is_active").default(true),
    createdAt: timestamp("created_at")
        .$defaultFn(() => new Date())
        .notNull(),
    updatedAt: timestamp("updated_at")
        .$defaultFn(() => new Date())
        .notNull(),
});

// Group meetings table
export const groupMeeting = pgTable("group_meeting", {
    id: text("id").primaryKey(),
    groupId: text("group_id")
        .notNull()
        .references(() => smallGroup.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    meetingDate: timestamp("meeting_date").notNull(),
    startTime: timestamp("start_time").notNull(),
    endTime: timestamp("end_time").notNull(),
    location: text("location"),
    createdBy: text("created_by")
        .notNull()
        .references(() => user.id),
    createdAt: timestamp("created_at")
        .$defaultFn(() => new Date())
        .notNull(),
    updatedAt: timestamp("updated_at")
        .$defaultFn(() => new Date())
        .notNull(),
});