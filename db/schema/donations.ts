import { pgTable, text, timestamp, integer, numeric, boolean } from "drizzle-orm/pg-core";
import { user } from "./auth";

// Donations table
export const donation = pgTable("donation", {
    id: text("id").primaryKey(),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
    currency: text("currency").default("IDR"),
    paymentMethod: text("payment_method", { enum: ["cash", "bank_transfer", "credit_card", "paypal"] }),
    notes: text("notes"),
    isAnonymous: boolean("is_anonymous").default(false),
    receiptSent: boolean("receipt_sent").default(false),
    createdAt: timestamp("created_at")
        .$defaultFn(() => new Date())
        .notNull(),
    updatedAt: timestamp("updated_at")
        .$defaultFn(() => new Date())
        .notNull(),
});

// Pledges table
export const pledge = pgTable("pledge", {
    id: text("id").primaryKey(),
    userId: text("user_id")
        .notNull()
        .references(() => user.id, { onDelete: "cascade" }),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
    currency: text("currency").default("IDR"),
    frequency: text("frequency", { enum: ["one_time", "weekly", "monthly", "quarterly", "yearly"] })
        .default("monthly"),
    startDate: timestamp("start_date").notNull(),
    endDate: timestamp("end_date"),
    notes: text("notes"),
    isActive: boolean("is_active").default(true),
    createdAt: timestamp("created_at")
        .$defaultFn(() => new Date())
        .notNull(),
    updatedAt: timestamp("updated_at")
        .$defaultFn(() => new Date())
        .notNull(),
});

// Donation receipts table
export const donationReceipt = pgTable("donation_receipt", {
    id: text("id").primaryKey(),
    donationId: text("donation_id")
        .notNull()
        .references(() => donation.id, { onDelete: "cascade" }),
    receiptNumber: text("receipt_number").notNull().unique(),
    issuedAt: timestamp("issued_at")
        .$defaultFn(() => new Date())
        .notNull(),
    sentAt: timestamp("sent_at"),
    sentTo: text("sent_to"), // email or address
    createdAt: timestamp("created_at")
        .$defaultFn(() => new Date())
        .notNull(),
    updatedAt: timestamp("updated_at")
        .$defaultFn(() => new Date())
        .notNull(),
});