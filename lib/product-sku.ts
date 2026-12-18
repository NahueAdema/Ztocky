import { randomUUID } from "crypto";

/**
 * Ztocky genera el código interno para que el comerciante no tenga que inventarlo.
 * Incluye una pista del workspace y un sufijo aleatorio: sku es @unique global
 * en prisma/schema.prisma, así que nunca puede repetirse entre negocios.
 */
export function generateProductSku(workspaceId?: string | null): string {
  const prefix = workspaceId
    ? workspaceId.replace(/[^a-z0-9]/gi, "").slice(0, 4).toUpperCase()
    : "GEN";
  const suffix = randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
  return `ZT-${prefix}-${suffix}`;
}
