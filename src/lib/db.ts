import { PrismaClient } from "@prisma/client";
import { CAMPOS_EN_MAYUSCULA, enMayuscula } from "./mayusculas";

/** Cliente con la regla de mayúsculas del inventario aplicada a toda escritura. */
function crearCliente() {
  return new PrismaClient().$extends({
    name: "mayusculas",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!CAMPOS_EN_MAYUSCULA[model]) return query(args);
          const a = args as Record<string, unknown>;
          switch (operation) {
            case "create":
            case "update":
            case "createMany":
            case "createManyAndReturn":
            case "updateMany":
            case "updateManyAndReturn":
              return query({ ...a, data: enMayuscula(model, a.data) } as typeof args);
            case "upsert":
              return query({ ...a, create: enMayuscula(model, a.create), update: enMayuscula(model, a.update) } as typeof args);
            default:
              return query(args);
          }
        },
      },
    },
  });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? (crearCliente() as unknown as PrismaClient);
// La extensión solo intercepta consultas (no cambia tipos de resultado), por eso se expone como PrismaClient.

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
