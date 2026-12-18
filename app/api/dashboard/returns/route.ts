import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { assertCanWrite, READ_ONLY_ERROR } from "@/lib/subscription";
import { can, permissionError } from "@/lib/permissions";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const prisma = getPrisma();
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim() ?? "";
  const limitParam = searchParams.get("limit");
  const offsetParam = searchParams.get("offset");
  const hasPagination = limitParam !== null || offsetParam !== null;
  const limit = hasPagination ? Math.min(Math.max(Number(limitParam) || 50, 1), 500) : undefined;
  const offset = hasPagination ? Math.max(Number(offsetParam) || 0, 0) : undefined;

  const where: Record<string, unknown> = { workspaceId: user.workspaceId };
  if (search) {
    const numSearch = Number(search);
    const productWhere: Record<string, unknown> = {
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { sku: { contains: search, mode: "insensitive" } },
      ],
    };
    const conditions: Record<string, unknown>[] = [
      { items: { some: { saleItem: { product: productWhere } } } },
    ];
    if (Number.isFinite(numSearch)) {
      conditions.push({ sale: { receiptNumber: numSearch } });
    }
    where.OR = conditions;
  }

  const [total, returns] = await Promise.all([
    prisma.return.count({ where }),
    prisma.return.findMany({
      where,
      include: {
        items: {
          include: {
            saleItem: { include: { product: true } },
          },
        },
        sale: true,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...(limit !== undefined ? { skip: offset ?? 0, take: limit } : {}),
    }),
  ]);

  return NextResponse.json({
    returns: returns.map((r) => ({
      id: r.id,
      saleId: r.saleId,
      receiptNumber: r.sale.receiptNumber,
      reason: r.reason,
      totalRefund: Number(r.totalRefund),
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      items: r.items.map((item) => ({
        id: item.id,
        productName: item.saleItem.product.name,
        productSku: item.saleItem.product.sku,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
        total: Number(item.total),
      })),
    })),
    total,
  });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!(await assertCanWrite(user))) {
    return NextResponse.json({ error: READ_ONLY_ERROR }, { status: 403 });
  }
  if (!can("sale:void", user.role)) {
    const denied = permissionError("No tenés permiso para registrar devoluciones.");
    return NextResponse.json(denied.json, { status: denied.status });
  }

  const body = await request.json();
  const { saleId, items, reason } = body;

  if (!saleId || !items || !Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: "Debe incluir al menos un item para devolver" }, { status: 400 });
  }

  const prisma = getPrisma();

  const sale = await prisma.sale.findFirst({
    where: { id: saleId, workspaceId: user.workspaceId },
    include: { items: { include: { product: true } } },
  });

  if (!sale) {
    return NextResponse.json({ error: "Venta no encontrada" }, { status: 404 });
  }

  const saleItemsMap = new Map(sale.items.map((si) => [si.id, si]));

  const normalized: { saleItemId: string; quantity: number }[] = [];
  for (const item of items) {
    const saleItemId = String((item as Record<string, unknown>)?.saleItemId ?? "");
    const quantity = Number((item as Record<string, unknown>)?.quantity);
    const saleItem = saleItemsMap.get(saleItemId);
    if (!saleItem) {
      return NextResponse.json({ error: `Item de venta ${saleItemId} no encontrado` }, { status: 404 });
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return NextResponse.json({
        error: `Cantidad inválida para ${saleItem.product.name}. Debe ser un entero mayor a 0.`,
      }, { status: 400 });
    }
    if (quantity > saleItem.quantity) {
      return NextResponse.json({
        error: `Cantidad inválida para ${saleItem.product.name}. Máximo: ${saleItem.quantity}`,
      }, { status: 400 });
    }
    normalized.push({ saleItemId, quantity });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const saleItemIds = normalized.map((i) => i.saleItemId);
      const alreadyReturned = await tx.returnItem.groupBy({
        by: ["saleItemId"],
        where: {
          saleItemId: { in: saleItemIds },
          return: { saleId, workspaceId: user.workspaceId!, status: { not: "CANCELED" } },
        },
        _sum: { quantity: true },
      });
      const returnedMap = new Map(alreadyReturned.map((r) => [r.saleItemId, r._sum.quantity ?? 0]));

      let totalRefund = 0;
      const returnItemsData: {
        saleItemId: string;
        quantity: number;
        unitPrice: number;
        total: number;
      }[] = [];

      for (const item of normalized) {
        const saleItem = saleItemsMap.get(item.saleItemId)!;
        const prev = returnedMap.get(item.saleItemId) ?? 0;
        const remaining = saleItem.quantity - prev;
        if (item.quantity > remaining) {
          throw new Error(
            remaining <= 0
              ? `"${saleItem.product.name}" ya fue devuelto por completo.`
              : `Solo quedan ${remaining} unidad(es) por devolver de "${saleItem.product.name}".`,
          );
        }
        const unitPrice = Number(saleItem.unitPrice);
        const total = unitPrice * item.quantity;
        totalRefund += total;
        returnItemsData.push({ saleItemId: item.saleItemId, quantity: item.quantity, unitPrice, total });
      }

      const createdReturn = await tx.return.create({
        data: {
          saleId,
          workspaceId: user.workspaceId!,
          userId: user.id,
          reason: reason || null,
          totalRefund,
          status: "COMPLETED",
          items: { create: returnItemsData },
        },
      });

      for (const item of returnItemsData) {
        const saleItem = saleItemsMap.get(item.saleItemId)!;
        await tx.product.update({
          where: { id: saleItem.productId },
          data: { currentStock: { increment: item.quantity } },
        });
      }

      return { id: createdReturn.id, totalRefund };
    });

    return NextResponse.json({ success: true, returnId: result.id, totalRefund: result.totalRefund }, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Error al crear la devolución";
    const status = e instanceof Error && (message.includes("ya fue devuelto") || message.includes("Solo quedan")) ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
