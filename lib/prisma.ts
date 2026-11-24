import { PrismaClient } from "@/prisma/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as {
    prisma?: PrismaClient;
    prismaSchemaVersion?: string;
};

const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL!,
});

const schemaVersion = "20261123223000_class_invitations";
if (globalForPrisma.prisma && globalForPrisma.prismaSchemaVersion !== schemaVersion) {
    void globalForPrisma.prisma.$disconnect();
    globalForPrisma.prisma = undefined;
}

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = prisma;
    globalForPrisma.prismaSchemaVersion = schemaVersion;
}
