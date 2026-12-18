/**
 * Convierte mensajes técnicos de la API / Prisma a lenguaje de comercio.
 * Se usa tanto en el servidor como en el navegador (sin dependencias de Node).
 */
export function friendlyError(raw: unknown, fallback = "No se pudo completar. Intentá de nuevo."): string {
  const message = typeof raw === "string" ? raw : raw instanceof Error ? raw.message : "";
  const text = message.trim();
  if (!text) return fallback;

  if (/unique constraint|ya existe un producto con ese sku|already exists/i.test(text)) {
    return "Ese código ya está en uso. Probá con otro.";
  }
  if (/no autorizado|unauthorized|sesi[oó]n/i.test(text)) {
    return "Tu sesión venció. Volvé a ingresar para continuar.";
  }
  if (/sin workspace/i.test(text)) {
    return "Falta elegir un negocio para continuar.";
  }
  if (/no ten[eé]s permiso|sin permiso|forbidden/i.test(text)) {
    return "No tenés permiso para hacer esto.";
  }
  if (/monto inv[aá]lido|amount/i.test(text)) {
    return "Ingresá un monto mayor a cero.";
  }
  if (/categor[ií]a inv[aá]lida/i.test(text)) {
    return "Elegí una categoría de la lista.";
  }
  if (/m[eé]todo de pago inv[aá]lido/i.test(text)) {
    return "Elegí un método de pago de la lista.";
  }
  if (/tasa de iva inv[aá]lida/i.test(text)) {
    return "Elegí una alícuota de IVA de la lista.";
  }
  if (/fecha inv[aá]lida/i.test(text)) {
    return "Revisá la fecha e intentá de nuevo.";
  }
  if (/ya est[aá] cerrado/i.test(text)) {
    return "Ese mes ya está cerrado y no se puede modificar.";
  }
  if (/stock insuficiente/i.test(text)) {
    const available = text.match(/(?:disponible|hay|stock)[^0-9]{0,20}(\d+)/i);
    return available
      ? `No quedan suficientes unidades. Hay ${available[1]} disponibles.`
      : "No hay suficientes unidades disponibles. Revisá el stock.";
  }
  if (/error de conexi[oó]n|failed to fetch|networkerror/i.test(text)) {
    return "No pudimos conectarnos. Revisá tu conexión e intentá de nuevo.";
  }
  if (/no encontrado|not found/i.test(text)) {
    return "No encontramos lo que querías modificar. Puede que ya no exista.";
  }
  if (/obligatorio|requerido/i.test(text)) {
    return "Falta completar un dato obligatorio.";
  }
  if (/ya existe|duplicad|conflicto/i.test(text)) {
    return "Ese dato ya está en uso. Probá con otro.";
  }
  if (/l[ií]mite|plan|suscripci[oó]n/i.test(text)) {
    return "Tu plan no permite hacer esto. Revisá tu suscripción.";
  }

  // Si el mensaje ya está en lenguaje de comercio, lo respetamos.
  const looksTechnical = /\b(prisma|postgres|sql|unique|invalid|failed|undefined|null|ECONN|error\s*:|cannot|at\s+\w+\s*\(|status\s*40\d|status\s*50\d)\b/i.test(text);
  if (!looksTechnical && text.length <= 160) return text;

  return fallback;
}
