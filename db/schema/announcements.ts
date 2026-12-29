import { pgTable, text, timestamp, boolean } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { role } from "./roles";

// Announcements table
export const announcement = pgTable("announcement", {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    content: text("content").notNull(),
    imageUrl: text("image_url"),
    isPublic: boolean("is_public").default(true),
    createdBy: text("created_by")
        .notNull()
        .references(() => user.id),
    createdAt: timestamp("created_at")
        .$defaultFn(() => new Date())
        .notNull(),
    updatedAt: timestamp("updated_at")
        .$defaultFn(() => new Date())
        .notNull(),
    publishedAt: timestamp("published_at"),
    expiresAt: timestamp("expires_at"),
});

// Announcement recipients junction table (for targeting specific roles/groups)
export const announcementRecipient = pgTable("announcement_recipient", {
    id: text("id").primaryKey(),
    announcementId: text("announcement_id")
        .notNull()
        .references(() => announcement.id, { onDelete: "cascade" }),
    recipientType: text("recipient_type", { enum: ["role", "user", "group"] })
        .notNull(),
    recipientId: text("recipient_id").notNull(), // ID of the role/user/group
    createdAt: timestamp("created_at")
        .$defaultFn(() => new Date())
        .notNull(),
});

// Notifications table
export const notification = pgTable("notification", {
    id: text("id").primaryKey(),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    message: text("message").notNull(),
    type: text("type", { enum: ["info", "warning", "error", "success"] })
        .default("info"),
    isRead: boolean("is_read").default(false),
    readAt: timestamp("read_at"),
    createdAt: timestamp("created_at")
        .$defaultFn(() => new Date())
        .notNull(),
    relatedEntityId: text("related_entity_id"), // ID of the entity this notification is about
    relatedEntityType: text("related_entity_type"), // Type of the entity (e.g., "event", "announcement")
});