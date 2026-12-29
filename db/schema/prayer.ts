import { pgTable, text, timestamp, boolean } from "drizzle-orm/pg-core";
import { user } from "./auth";

// Prayer requests table
export const prayerRequest = pgTable("prayer_request", {
    id: text("id").primaryKey(),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    request: text("request").notNull(),
    isPublic: boolean("is_public").default(false),
    isAnswered: boolean("is_answered").default(false),
    answeredAt: timestamp("answered_at"),
    answeredBy: text("answered_by")
        .references(() => user.id),
    createdAt: timestamp("created_at")
        .$defaultFn(() => new Date())
        .notNull(),
    updatedAt: timestamp("updated_at")
        .$defaultFn(() => new Date())
        .notNull(),
});

// Prayer updates table
export const prayerUpdate = pgTable("prayer_update", {
    id: text("id").primaryKey(),
    prayerRequestId: text("prayer_request_id")
        .notNull()
        .references(() => prayerRequest.id, { onDelete: "cascade" }),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    update: text("update").notNull(),
    isPrivate: boolean("is_private").default(false),
    createdAt: timestamp("created_at")
        .$defaultFn(() => new Date())
        .notNull(),
    updatedAt: timestamp("updated_at")
        .$defaultFn(() => new Date())
        .notNull(),
});