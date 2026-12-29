import { pgTable, text, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import { user, session } from "./auth";
import { ministry, team } from "./ministries";

// Schedules table
export const schedule = pgTable("schedule", {
    id: text("id").primaryKey(),
    ministryId: text("ministry_id")
        .notNull()
        .references(() => ministry.id, { onDelete: "cascade" }),
    teamId: text("team_id")
        .notNull()
        .references(() => team.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    startDate: timestamp("start_date").notNull(),
    endDate: timestamp("end_date").notNull(),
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

// Shifts table
export const shift = pgTable("shift", {
    id: text("id").primaryKey(),
    scheduleId: text("schedule_id")
        .notNull()
        .references(() => schedule.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    startTime: timestamp("start_time").notNull(),
    endTime: timestamp("end_time").notNull(),
    requiredVolunteers: integer("required_volunteers").default(1),
    createdAt: timestamp("created_at")
        .$defaultFn(() => new Date())
        .notNull(),
    updatedAt: timestamp("updated_at")
        .$defaultFn(() => new Date())
        .notNull(),
});

// Assignments table
export const assignment = pgTable("assignment", {
    id: text("id").primaryKey(),
    shiftId: text("shift_id")
        .notNull()
        .references(() => shift.id, { onDelete: "cascade" }),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    status: text("status", { enum: ["pending", "confirmed", "declined"] })
        .default("pending"),
    notes: text("notes"),
    confirmedAt: timestamp("confirmed_at"),
    declinedAt: timestamp("declined_at"),
    createdAt: timestamp("created_at")
        .$defaultFn(() => new Date())
        .notNull(),
    updatedAt: timestamp("updated_at")
        .$defaultFn(() => new Date())
        .notNull(),
});