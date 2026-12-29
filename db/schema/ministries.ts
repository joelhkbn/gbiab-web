import { pgTable, text, timestamp, boolean } from "drizzle-orm/pg-core";
import { user } from "./auth";

// Ministries table
export const ministry = pgTable("ministry", {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    isActive: boolean("is_active").default(true),
    createdAt: timestamp("created_at")
        .$defaultFn(() => new Date())
        .notNull(),
    updatedAt: timestamp("updated_at")
        .$defaultFn(() => new Date())
        .notNull(),
});

// Teams table
export const team = pgTable("team", {
    id: text("id").primaryKey(),
    ministryId: text("ministry_id")
        .notNull()
        .references(() => ministry.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    isActive: boolean("is_active").default(true),
    createdAt: timestamp("created_at")
        .$defaultFn(() => new Date())
        .notNull(),
    updatedAt: timestamp("updated_at")
        .$defaultFn(() => new Date())
        .notNull(),
});

// Team members junction table
export const teamMember = pgTable("team_member", {
    id: text("id").primaryKey(),
    teamId: text("team_id")
        .notNull()
        .references(() => team.id, { onDelete: "cascade" }),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").default("member"),
    isLeader: boolean("is_leader").default(false),
    joinedAt: timestamp("joined_at")
        .$defaultFn(() => new Date())
        .notNull(),
    leftAt: timestamp("left_at"),
    createdAt: timestamp("created_at")
        .$defaultFn(() => new Date())
        .notNull(),
    updatedAt: timestamp("updated_at")
        .$defaultFn(() => new Date())
        .notNull(),
});