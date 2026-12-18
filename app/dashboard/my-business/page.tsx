"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2, Check, Circle, Landmark, Mail, MapPin, Phone, Receipt,
  Save, Shield, Store,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ExampleHint } from "@/components/ui/example-hint";
import { Field, Select, Textarea } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { friendlyError } from "@/lib/friendly-error";

type StoreSettings = {
  businessName: string | null;
  cuit: string | null;
  address: string | null;
  city: string | null;
  phone: string | null;
  contactEmail: string | null;
  taxRegime: string | null;
  saleConditions: string | null;
  maxDiscountPct: number;
  voidPermission: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CUIT_PATTERN = /^(\d{11}|\d{2}-\d{8}-\d)$/;

export default function MyBusinessPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [saved, setSaved] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [openHelp, setOpenHelp] = useState<"cuit" | "regime" | null>(null);

  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard/workspace/store-settings");
      if (res.ok) {
        const data = await res.json();
        setSettings(data);
        setSaved(data);
      }
    } catch {
      toast(friendlyError("error de conexión"), "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const dirty = useMemo(
    () => Boolean(settings && saved && JSON.stringify(settings) !== JSON.stringify(saved)),
    [settings, saved],
  );

  // Aviso al recargar o cerrar la pestaña con cambios sin guardar.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Aviso al ir a otra pantalla desde un link del dashboard.
  useEffect(() => {
    if (!dirty) return;
    const warnBeforeLeaving = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as HTMLElement).closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank") return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:")) return;
      event.preventDefault();
      setPendingHref(href);
    };
    document.addEventListener("click", warnBeforeLeaving, true);
    return () => document.removeEventListener("click", warnBeforeLeaving, true);
  }, [dirty]);

  const update = (field: keyof StoreSettings, value: string | number) => {
    setSettings((prev) => (prev ? { ...prev, [field]: value } : prev));
    setSaveError(null);
  };

  const saveAll = async () => {
    if (!settings) return;
    setSaving(true);
    setSaveError(null);
    try {
      const res = await fetch("/api/dashboard/workspace/store-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(friendlyError(data.error, "No se pudo guardar. Intentá de nuevo."));
      const next: StoreSettings = data.settings ?? settings;
      setSettings(next);
      setSaved(next);
      toast("Listo, guardé los datos de tu negocio.", "success");
    } catch (error) {
      const message = friendlyError(error, "No se pudo guardar. Intentá de nuevo.");
      setSaveError(message);
      toast(message, "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="page-title text-3xl font-bold tracking-tight">Mi negocio</h1>
        <p className="text-sm text-muted-foreground">Trayendo los datos de tu negocio...</p>
      </div>
    );
  }

  if (!settings) return null;

  const checklist = [
    { label: "Nombre del negocio", done: Boolean(settings.businessName?.trim()) },
    { label: "Dirección", done: Boolean(settings.address?.trim()) },
    { label: "Datos fiscales", done: Boolean(settings.cuit?.trim() && settings.taxRegime) },
    { label: "Reglas de venta", done: settings.maxDiscountPct > 0 || Boolean(settings.voidPermission) },
  ];
  const completedCount = checklist.filter((step) => step.done).length;

  const emailWarning = settings.contactEmail && !EMAIL_PATTERN.test(settings.contactEmail)
    ? "Este email no parece completo. Ejemplo: info@micomercio.com"
    : undefined;
  const cuitWarning = settings.cuit && !CUIT_PATTERN.test(settings.cuit)
    ? "Revisá el CUIT. Ejemplo: 20-12345678-9."
    : undefined;

  return (
    <div className="space-y-6 pb-24 animate-fade-in">
      <div>
        <h1 className="page-title text-3xl font-bold tracking-tight">Mi negocio</h1>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Cambiá lo que quieras y guardá todo con un solo botón.
        </p>
      </div>

      <section className="rounded-2xl border border-primary/20 bg-primary-light/40 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Store className="h-5 w-5 text-primary" aria-hidden />
            <p className="text-base font-bold text-primary-dark">
              Tu negocio está listo: {completedCount} de {checklist.length} pasos
            </p>
          </div>
          <p className="text-sm text-muted-foreground">
            {completedCount === checklist.length ? "Completaste todo. ¡Excelente!" : "Podés completarlos cuando quieras."}
          </p>
        </div>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {checklist.map((step) => (
            <li
              key={step.label}
              className={`flex items-center gap-2 rounded-xl bg-card/80 px-3 py-2 text-sm font-medium ${step.done ? "text-success" : "text-muted-foreground"}`}
            >
              {step.done
                ? <Check className="h-4 w-4 shrink-0" aria-hidden />
                : <Circle className="h-4 w-4 shrink-0" aria-hidden />}
              {step.label}
              <span className="ml-auto text-xs">{step.done ? "Listo" : "Falta"}</span>
            </li>
          ))}
        </ul>
      </section>

      {saveError && (
        <p role="alert" className="rounded-xl border border-danger/25 bg-danger-light/60 p-4 text-sm font-medium text-danger">
          {saveError}
        </p>
      )}

      <Card className="card-hover">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white">
              <Building2 className="h-5 w-5" aria-hidden />
            </span>
            Datos de tu negocio
          </CardTitle>
          <CardDescription className="text-sm">Lo que aparece en tus tickets y comprobantes.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Nombre del negocio" hint="Ej: Café La Esquina." hintClassName="text-sm">
            {(props) => (
              <Input
                {...props}
                value={settings.businessName ?? ""}
                onChange={(event) => update("businessName", event.target.value)}
                placeholder="Mi comercio"
              />
            )}
          </Field>
          <Field
            label={
              <span className="flex flex-wrap items-center gap-2">
                CUIT
                <button
                  type="button"
                  onClick={() => setOpenHelp((value) => (value === "cuit" ? null : "cuit"))}
                  aria-expanded={openHelp === "cuit"}
                  className="text-sm font-semibold text-primary underline decoration-primary/30 underline-offset-2"
                >
                  ¿Qué es esto?
                </button>
              </span>
            }
            hint={cuitWarning ?? "Ej: 20-12345678-9. Aparece en los comprobantes."}
            hintClassName={cuitWarning ? "text-sm font-semibold text-warning" : "text-sm"}
          >
            {(props) => (
              <Input
                {...props}
                value={settings.cuit ?? ""}
                onChange={(event) => update("cuit", event.target.value)}
                placeholder="20-12345678-9"
              />
            )}
          </Field>
          {openHelp === "cuit" && (
            <p className="rounded-xl bg-primary-light/50 p-4 text-sm leading-6 text-primary-dark sm:col-span-2">
              Es el número con el que tu negocio está registrado ante la AFIP. Está en tu constancia de inscripción.
              Si no lo tenés a mano, podés dejarlo vacío y completarlo después.
              <ExampleHint>Ej: 20-12345678-9.</ExampleHint>
            </p>
          )}
          <Field label="Dirección" hintClassName="text-sm">
            {(props) => (
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  {...props}
                  value={settings.address ?? ""}
                  onChange={(event) => update("address", event.target.value)}
                  placeholder="Av. Corrientes 1234"
                  className="pl-9"
                />
              </div>
            )}
          </Field>
          <Field label="Localidad" hintClassName="text-sm">
            {(props) => (
              <Input
                {...props}
                value={settings.city ?? ""}
                onChange={(event) => update("city", event.target.value)}
                placeholder="Buenos Aires"
              />
            )}
          </Field>
          <Field label="Teléfono" hintClassName="text-sm">
            {(props) => (
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  {...props}
                  value={settings.phone ?? ""}
                  onChange={(event) => update("phone", event.target.value)}
                  placeholder="+54 11 1234-5678"
                  className="pl-9"
                />
              </div>
            )}
          </Field>
          <Field
            label="Email de contacto"
            hint={emailWarning ?? "Para que tus clientes sepan dónde escribirte."}
            hintClassName={emailWarning ? "text-sm font-semibold text-warning" : "text-sm"}
          >
            {(props) => (
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  {...props}
                  value={settings.contactEmail ?? ""}
                  onChange={(event) => update("contactEmail", event.target.value)}
                  placeholder="info@micomercio.com"
                  className="pl-9"
                />
              </div>
            )}
          </Field>
        </CardContent>
      </Card>

      <Card className="card-hover">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
              <Landmark className="h-5 w-5 text-primary" aria-hidden />
            </span>
            Datos fiscales
          </CardTitle>
          <CardDescription className="text-sm">Cómo está registrado tu negocio.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field
            label={
              <span className="flex flex-wrap items-center gap-2">
                Régimen impositivo
                <button
                  type="button"
                  onClick={() => setOpenHelp((value) => (value === "regime" ? null : "regime"))}
                  aria-expanded={openHelp === "regime"}
                  className="text-sm font-semibold text-primary underline decoration-primary/30 underline-offset-2"
                >
                  ¿Qué es esto?
                </button>
              </span>
            }
            hint="Elegí la opción que figure en tu constancia."
            hintClassName="text-sm"
          >
            {(props) => (
              <Select
                {...props}
                value={settings.taxRegime ?? ""}
                onChange={(event) => update("taxRegime", event.target.value)}
              >
                <option value="">Seleccionar...</option>
                <option value="MONOTRIBUTO">Monotributo</option>
                <option value="RESPONSABLE_INSCRIPTO">Responsable inscripto</option>
                <option value="EXENTO">Exento</option>
              </Select>
            )}
          </Field>
          {openHelp === "regime" && (
            <p className="rounded-xl bg-primary-light/50 p-4 text-sm leading-6 text-primary-dark">
              Es la forma en que tu negocio tribute. Monotributo es la más común en comercios chicos.
              Si no sabés cuál es, preguntale a tu contador o dejalo vacío por ahora.
              <ExampleHint>Ej: si facturás poco y sos monotributista, elegí “Monotributo”.</ExampleHint>
            </p>
          )}
        </CardContent>
      </Card>

      <Card className="card-hover">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
              <Receipt className="h-5 w-5 text-primary" aria-hidden />
            </span>
            Comprobantes
          </CardTitle>
          <CardDescription className="text-sm">Texto que aparece al pie de los tickets.</CardDescription>
        </CardHeader>
        <CardContent>
          <Field label="Condiciones de venta" hint="Opcional. Ej: contado, transferencia y tarjetas." hintClassName="text-sm">
            {(props) => (
              <Textarea
                {...props}
                value={settings.saleConditions ?? ""}
                onChange={(event) => update("saleConditions", event.target.value)}
                placeholder="Ej: Contado, transferencia bancaria, tarjetas de crédito y débito."
              />
            )}
          </Field>
        </CardContent>
      </Card>

      <Card className="card-hover">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-warning/10">
              <Shield className="h-5 w-5 text-warning" aria-hidden />
            </span>
            Reglas de venta
          </CardTitle>
          <CardDescription className="text-sm">Descuentos y quién puede anular una venta.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Tope de descuento (%)" hint="0 = sin límite. 50 = como máximo 50%." hintClassName="text-sm">
            {(props) => (
              <Input
                {...props}
                type="number"
                min={0}
                max={100}
                value={settings.maxDiscountPct}
                onChange={(event) => update("maxDiscountPct", Math.max(0, Math.min(100, Number(event.target.value))))}
                placeholder="0"
              />
            )}
          </Field>
          <Field label="Quién puede anular ventas" hintClassName="text-sm">
            {(props) => (
              <Select
                {...props}
                value={settings.voidPermission}
                onChange={(event) => update("voidPermission", event.target.value)}
              >
                <option value="ONLY_OWNER">Solo el dueño</option>
                <option value="OWNER_ADMIN">Dueño y encargados</option>
                <option value="ALL">Todos los miembros</option>
              </Select>
            )}
          </Field>
        </CardContent>
      </Card>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 px-4 py-3 shadow-[0_-8px_24px_-16px_rgba(0,0,0,0.35)] backdrop-blur sm:left-auto sm:right-0 sm:w-auto sm:rounded-tl-2xl sm:border-l sm:p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <p className={`text-sm font-medium ${dirty ? "text-warning" : "text-muted-foreground"}`}>
            {dirty ? "Tenés cambios sin guardar." : "Todo está guardado."}
          </p>
          <Button className="h-12 px-6" onClick={saveAll} disabled={!dirty || saving}>
            <Save className="h-5 w-5" aria-hidden />
            {saving ? "Guardando..." : "Guardar cambios"}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingHref)}
        title="¿Salir sin guardar?"
        description="Tenés cambios sin guardar en Mi negocio. Si salís ahora, se pierden."
        confirmLabel="Salir sin guardar"
        variant="warning"
        onCancel={() => setPendingHref(null)}
        onConfirm={() => {
          const href = pendingHref;
          setPendingHref(null);
          if (href) router.push(href);
        }}
      />
    </div>
  );
}
