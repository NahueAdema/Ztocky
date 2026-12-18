import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { assertCanWrite, READ_ONLY_ERROR } from "@/lib/subscription";
import { generateProductSku } from "@/lib/product-sku";
import { friendlyError } from "@/lib/friendly-error";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!(await assertCanWrite(user))) {
    return NextResponse.json({ error: READ_ONLY_ERROR }, { status: 403 });
  }

  const body = await request.json();
  const { type, records } = body;

  if (!type || !Array.isArray(records) || records.length === 0) {
    return NextResponse.json({ error: "Tipo y registros son obligatorios" }, { status: 400 });
  }

  const prisma = getPrisma();
  let created = 0;
  const errors: string[] = [];

  if (type === "products") {
    for (const [index, record] of records.entries()) {
      const lower: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(record as Record<string, unknown>)) {
        lower[String(k).trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")] = v;
      }
      const value = (...keys: string[]) => {
        for (const key of keys) {
          const found = lower[key];
          if (found !== undefined && found !== null && String(found).trim() !== "") return found;
        }
        return undefined;
      };

      const name = String(value("nombre", "name") ?? "").trim();
      if (!name) {
        errors.push(`Fila ${index + 2}: falta el nombre del producto.`);
        continue;
      }
      try {
        await prisma.product.create({
          data: {
            name,
            sku: String(value("sku", "codigo") ?? "").trim() || generateProductSku(user.workspaceId),
            description: value("descripcion", "description") ? String(value("descripcion", "description")) : null,
            imageUrl: null,
            currentStock: Number(value("stock", "stockactual", "currentstock")) || 0,
            minStock: Number(value("minimo", "stockminimo", "minstock")) || 10,
            costPrice: Number(value("costo", "costprice")) || 0,
            sellingPrice: Number(value("precio", "venta", "precioventa", "sellingprice")) || 0,
            category: value("categoria", "category") ? String(value("categoria", "category")) : null,
            isActive: String(value("activo", "isactive") ?? "true") !== "false",
            workspaceId: user.workspaceId,
          },
        });
        created++;
      } catch (e: unknown) {
        errors.push(`"${name}": ${friendlyError(e, "No se pudo agregar este producto.")}`);
      }
    }
  } else if (type === "suppliers") {
    for (const record of records) {
      try {
        const lower: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(record)) {
          lower[k.trim().toLowerCase()] = v;
        }
        await prisma.supplier.create({
          data: {
            name: String(lower.name ?? ""),
            contactEmail: lower.contactemail ? String(lower.contactemail) : null,
            contactPhone: lower.contactphone ? String(lower.contactphone) : null,
            leadTime: Number(lower.leadtime) || 7,
            shippingCost: Number(lower.shippingcost) || 0,
            reliability: Number(lower.reliability) || 4.5,
            notes: lower.notes ? String(lower.notes) : null,
            workspaceId: user.workspaceId,
          },
        });
        created++;
      } catch (e: unknown) {
        errors.push(`Proveedor ${record.name}: ${friendlyError(e, "No se pudo agregar este proveedor.")}`);
      }
    }
  } else if (type === "sales") {
    for (const record of records) {
      try {
        const product = await prisma.product.findFirst({
          where: {
            AND: [
              { OR: [{ sku: record.sku }, { id: record.productId }] },
              { workspaceId: user.workspaceId },
            ],
          },
        });

        if (!product) {
          errors.push(`Producto no encontrado: ${record.sku ?? record.productId}`);
          continue;
        }

        const quantity = Number(record.quantity);
        const unitPrice = Number(record.unitPrice);
        const totalAmount = quantity * unitPrice;

        const maxSale = await prisma.sale.findFirst({
          where: { workspaceId: user.workspaceId },
          orderBy: { receiptNumber: "desc" },
        });
        const receiptNumber = (maxSale?.receiptNumber ?? 0) + 1;

        await prisma.sale.create({
          data: {
            workspaceId: user.workspaceId,
            userId: user.id,
            receiptNumber,
            paymentMethod: "CASH",
            totalAmount,
            saleDate: new Date(record.saleDate),
            items: {
              create: {
                productId: product.id,
                quantity,
                unitPrice,
                totalPrice: totalAmount,
              },
            },
          },
        });
        created++;
      } catch (e: unknown) {
        errors.push(`Venta: ${friendlyError(e, "No se pudo agregar esta venta.")}`);
      }
    }
  } else {
    return NextResponse.json({ error: "Tipo de importacion no soportado" }, { status: 400 });
  }

  return NextResponse.json({
    created,
    total: records.length,
    errors: errors.length > 0 ? errors : undefined,
  });
}
