import { pgTable, text, timestamp, jsonb } from "drizzle-orm/pg-core";
import { user } from "./auth";

// Audit logs table
export const auditLog = pgTable("audit_log", {
    id: text("id").primaryKey(),
    userId: text("user_id")
        .references(() => user.id, { onDelete: "set null" }),
    action: text("action").notNull(), // e.g., "CREATE", "UPDATE", "DELETE"
    entityType: text("entity_type").notNull(), // e.g., "user", "event", "donation"
    entityId: text("entity_id"), // ID of the entity being acted upon
    oldValues: jsonb("old_values"), // JSON of the entity before changes
    newValues: jsonb("new_values"), // JSON of the entity after changes
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at")
        .$defaultFn(() => new Date())
        .notNull(),
});