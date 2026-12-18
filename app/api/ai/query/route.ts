import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { askAI } from "@/lib/ai/groq";
import { computeAccessState, getOrCreateSubscription } from "@/lib/subscription";

type ProductItem = { quantity: number };
type CatalogItem = {
  unitPrice: number | { toString(): string };
  supplier: { name: string; leadTime: number | null };
};
type ProductRow = {
  name: string;
  sku: string;
  currentStock: number;
  sellingPrice: number | { toString(): string };
  costPrice: number | { toString(): string };
  category: string | null;
  saleItems: ProductItem[];
  catalogItems: CatalogItem[];
};
type SupplierRow = {
  name: string;
  leadTime: number | null;
  shippingCost: number | { toString(): string };
  reliability: number | null;
};
type AlertRow = {
  type: string;
  productId: string;
  message: string;
};

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const subscription = await getOrCreateSubscription(user.workspaceId);
  const access = computeAccessState({ isSuperAdmin: user.globalRole === "SUPER_ADMIN", subscription });
  const limit = access.limits.aiMessagesPerDay;
  const prisma = getPrisma();
  const day = todayKey();
  const usage = await prisma.aiUsage.findUnique({
    where: { workspaceId_date: { workspaceId: user.workspaceId, date: day } },
    select: { count: true },
  });
  const used = usage?.count ?? 0;
  const remaining = Number.isFinite(limit) ? Math.max(0, (limit as number) - used) : null;

  return NextResponse.json({
    usage: { used, limit: Number.isFinite(limit) ? limit : null, remaining },
    enabled: access.limits.aiEnabled && limit !== 0,
  });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { query } = await request.json();
  if (!query?.trim()) {
    return NextResponse.json({ error: "Consulta requerida" }, { status: 400 });
  }
  if (query.length > 800) {
    return NextResponse.json({ error: "La consulta es muy larga. Resumila en unas pocas líneas." }, { status: 400 });
  }

  const subscription = await getOrCreateSubscription(user.workspaceId);
  const access = computeAccessState({ isSuperAdmin: user.globalRole === "SUPER_ADMIN", subscription });
  const limit = access.limits.aiMessagesPerDay;

  if (!access.limits.aiEnabled || limit === 0) {
    return NextResponse.json(
      { error: "La IA no está disponible en tu plan actual." },
      { status: 403 },
    );
  }

  const prisma = getPrisma();
  const where = { workspaceId: user.workspaceId };
  const day = todayKey();

  if (Number.isFinite(limit)) {
    const usage = await prisma.aiUsage.findUnique({
      where: { workspaceId_date: { workspaceId: user.workspaceId, date: day } },
      select: { count: true },
    });
    const used = usage?.count ?? 0;
    if (used >= limit) {
      return NextResponse.json(
        {
          error: `Llegaste al límite de ${limit} consultas por día de este espacio de trabajo. Esta función es experimental y pronto vamos a traer una IA más potente para facilitarte todavía más la vida.`,
          limitReached: true,
          used,
          limit,
        },
        { status: 429 },
      );
    }
  }

  const [products, suppliers, alerts, orderCount] = await Promise.all([
    prisma.product.findMany({
      where,
      include: {
        saleItems: {
          where: {
            sale: { saleDate: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } },
          },
        },
        catalogItems: { include: { supplier: true } },
      },
      orderBy: { name: "asc" },
      take: 200,
    }),
    prisma.supplier.findMany({ where, orderBy: { name: "asc" } }),
    prisma.alert.findMany({
      where: { ...where, isResolved: false },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.purchaseOrder.count({ where }),
  ]);

  const productSummary = (products as unknown as ProductRow[]).map((p) => {
    const sold = p.saleItems.reduce((s, item) => s + item.quantity, 0);
    const burnRate = sold / 30;
    const cheapest = p.catalogItems.length > 0
      ? Math.min(...p.catalogItems.map((c) => Number(c.unitPrice)))
      : 0;
    return {
      nombre: p.name,
      sku: p.sku,
      stock: p.currentStock,
      precioVenta: Number(p.sellingPrice),
      precioCosto: Number(p.costPrice),
      categoria: p.category,
      vendidoUltimos30Dias: sold,
      burnRate: Number(burnRate.toFixed(1)),
      diasRestantes: burnRate > 0 ? Math.floor(p.currentStock / burnRate) : "sin ventas",
      mejorPrecioProveedor: cheapest,
      proveedores: p.catalogItems.map((c) => ({
        nombre: c.supplier.name,
        precio: Number(c.unitPrice),
        leadTime: c.supplier.leadTime,
      })),
    };
  });

  const supplierSummary = (suppliers as unknown as SupplierRow[]).map((s) => ({
    nombre: s.name,
    leadTime: s.leadTime,
    costoEnvio: Number(s.shippingCost),
    confiabilidad: s.reliability,
  }));

  const alertSummary = (alerts as unknown as AlertRow[]).map((a) => ({
    tipo: a.type,
    producto: a.productId,
    mensaje: a.message,
  }));

  const context = {
    productos: productSummary,
    proveedores: supplierSummary,
    alertasPendientes: alertSummary,
    totalOrdenesCompra: orderCount,
    periodo: "últimos 30 días",
  };

  const systemPrompt = `Sos un asistente de inventario experto en logística y supply chain. Trabajas para Ztocky, un sistema de gestión de stock.

El usuario te va a hacer una pregunta sobre el negocio en lenguaje natural.
Tenes acceso a datos reales del workspace: productos, ventas, proveedores, alertas y órdenes.

Respondé SIEMPRE en español argentino, claro y profesional.
Si la pregunta requiere un número o cálculo, mostralo formateado con $ o unidades.
Si no tenés datos suficientes para responder algo, decilo honestamente.
Sé conciso: 3-4 párrafos máximo.
Si la pregunta es de análisis, incluí una recomendación accionable.
No inventes datos que no estén en el contexto que te pasamos.`;

  const prompt = `Contexto actual del inventario (en formato JSON):

${JSON.stringify(context, null, 2)}

Pregunta del usuario: "${query}"

Respondé analizando los datos reales del contexto. Si te preguntan por productos específicos, usa los nombres reales del contexto.`;

  try {
    const { answer } = await askAI([
      { role: "system", content: systemPrompt },
      { role: "user", content: prompt },
    ]);

    // Count only successful AI responses
    await prisma.aiUsage.upsert({
      where: { workspaceId_date: { workspaceId: user.workspaceId, date: day } },
      create: { workspaceId: user.workspaceId, date: day, count: 1 },
      update: { count: { increment: 1 } },
    });

    const usageRow = await prisma.aiUsage.findUnique({
      where: { workspaceId_date: { workspaceId: user.workspaceId, date: day } },
      select: { count: true },
    });
    const used = usageRow?.count ?? 1;
    const remaining = Number.isFinite(limit) ? Math.max(0, (limit as number) - used) : null;

    return NextResponse.json({ answer, usage: { used, limit: Number.isFinite(limit) ? limit : null, remaining } });
  } catch (error) {
    console.error("Error en IA:", error);
    return NextResponse.json({
      answer: "Lo siento, hubo un error al procesar tu consulta. Verificá que las API keys de IA estén configuradas correctamente.",
    });
  }
}
