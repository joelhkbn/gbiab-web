import { pgTable, text, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import { user } from "./auth";

// Events table
export const event = pgTable("event", {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    location: text("location"),
    startDate: timestamp("start_date").notNull(),
    endDate: timestamp("end_date").notNull(),
    registrationDeadline: timestamp("registration_deadline"),
    maxParticipants: integer("max_participants"),
    imageUrl: text("image_url"),
    isPublic: boolean("is_public").default(true),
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

// Event registrations table
export const eventRegistration = pgTable("event_registration", {
    id: text("id").primaryKey(),
    eventId: text("event_id")
        .notNull()
        .references(() => event.id, { onDelete: "cascade" }),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    status: text("status", { enum: ["pending", "confirmed", "cancelled"] })
        .default("pending"),
    registeredAt: timestamp("registered_at")
        .$defaultFn(() => new Date())
        .notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at")
        .$defaultFn(() => new Date())
        .notNull(),
    updatedAt: timestamp("updated_at")
        .$defaultFn(() => new Date())
        .notNull(),
});

// Event attendance table
export const eventAttendance = pgTable("event_attendance", {
    id: text("id").primaryKey(),
    eventId: text("event_id")
        .notNull()
        .references(() => event.id, { onDelete: "cascade" }),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    checkedInAt: timestamp("checked_in_at"),
    checkedOutAt: timestamp("checked_out_at"),
    isCheckedIn: boolean("is_checked_in").default(false),
    notes: text("notes"),
    createdAt: timestamp("created_at")
        .$defaultFn(() => new Date())
        .notNull(),
    updatedAt: timestamp("updated_at")
        .$defaultFn(() => new Date())
        .notNull(),
});