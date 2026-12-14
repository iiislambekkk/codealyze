import { PrismaClient } from "@/prisma/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

const globalForPrisma = globalThis as unknown as {
    prisma?: PrismaClient;
    prismaSchemaVersion?: string;
};

// Read-then-write transactions use a no-op UPDATE to acquire the SQLite write lock.
const adapter = new PrismaBetterSqlite3({
    url: process.env.SQLITE_DATABASE_URL ?? "file:./prisma/codegrade.sqlite",
});

const schemaVersion = "20261214120000_assignment_rubric";
if (globalForPrisma.prisma && globalForPrisma.prismaSchemaVersion !== schemaVersion) {
    void globalForPrisma.prisma.$disconnect();
    globalForPrisma.prisma = undefined;
}

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = prisma;
    globalForPrisma.prismaSchemaVersion = schemaVersion;
}
