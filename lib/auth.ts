import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/db"; // your drizzle instance
import { account, session, user, verification } from "@/db/schema/auth";
import { role, userRole } from "@/db/schema/roles";

export const auth = betterAuth({
    database: drizzleAdapter(db, {
        provider: "pg", // or "mysql", "sqlite"
        schema: {
            user: user,
            account: account,
            session: session,
            verification: verification,
        }
    }),
    emailAndPassword: {
        enabled: true,
    },
    account: {
        accountLinking: {
            enabled: true,
        },
    },
    emailVerification: {
        sendOnSignUp: true,
    },
    session: {
        expiresIn: 60 * 60 * 24 * 7, // 7 days
        cookie: {
            secure: process.env.NODE_ENV === "production",
        },
    },
    user: {
        // Tambahkan field tambahan untuk user profile
        additionalFields: {
            firstName: {
                type: "string",
                required: false,
                returned: true,
            },
            lastName: {
                type: "string",
                required: false,
                returned: true,
            },
            phoneNumber: {
                type: "string",
                required: false,
                returned: true,
            },
            birthDate: {
                type: "date",
                required: false,
                returned: true,
            },
            gender: {
                type: "string",
                required: false,
                returned: true,
            },
            address: {
                type: "string",
                required: false,
                returned: true,
            },
            bio: {
                type: "string",
                required: false,
                returned: true,
            },
            avatarUrl: {
                type: "string",
                required: false,
                returned: true,
            },
        },
    },
    plugins: [
        // Plugin untuk manajemen role
        {
            id: "role-management",
            hooks: {
                after: [
                    {
                        hook: "signIn",
                        handler: async (session) => {
                            // Tambahkan informasi role ke session
                            const userRoles = await db.select().from(userRole).where(
                                // @ts-ignore - ini akan diperbaiki dengan definisi type yang tepat
                                userRole.userId, 
                                session.user.id
                            );
                            
                            return {
                                session: {
                                    ...session,
                                    user: {
                                        ...session.user,
                                        roles: userRoles,
                                    },
                                },
                            };
                        },
                    },
                ],
            },
        },
    ],
});