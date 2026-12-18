"use client";

import { useState, type ElementType, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Boxes,
  ChevronDown,
  HelpCircle,
  Landmark,
  MessageSquare,
  Package,
  ReceiptText,
  ShieldCheck,
  ShoppingCart,
  Store,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ExampleHint } from "@/components/ui/example-hint";

type FirstStep = {
  title: string;
  summary: string;
  icon: ElementType;
  href: string;
  action: string;
  steps: string[];
  extra?: ReactNode;
};

const FIRST_STEPS: FirstStep[] = [
  {
    title: "Cargar un producto",
    summary: "Nombre, cuántos tenés y precio. En 20 segundos.",
    icon: Boxes,
    href: "/dashboard/products",
    action: "Ir a Mi stock",
    steps: [
      "Tocá “Agregar producto”.",
      "Escribí el nombre, la cantidad y el precio de venta.",
      "Tocá “Listo, agregalo”. Si te equivocaste, podés deshacer.",
    ],
    extra: (
      <p className="text-sm leading-6 text-muted-foreground">
        No tenés que escribir ningún código: nosotros lo generamos.
        <ExampleHint>Ej: ZT-MI-NEGOCIO-4821. Si escaneás un código de barras, usamos ese.</ExampleHint>
      </p>
    ),
  },
  {
    title: "Corregir el stock",
    summary: "Decir cuántas unidades quedan, sin tablas.",
    icon: Boxes,
    href: "/dashboard/products",
    action: "Ver mis productos",
    steps: [
      "Buscá el producto por nombre.",
      "Tocá el − o el + hasta que quede correcto.",
      "Si te pasaste, tocá Deshacer.",
    ],
  },
  {
    title: "Vender",
    summary: "Cobrar y dejar constancia de la venta.",
    icon: ShoppingCart,
    href: "/dashboard/pos",
    action: "Ir a vender",
    steps: [
      "Buscá el producto o escaneá su código.",
      "Sumá la cantidad y revisá el total.",
      "Elegí cómo te pagaron y confirmá.",
    ],
  },
  {
    title: "Anotar un gasto",
    summary: "Tres preguntas: qué, cuánto y cuándo.",
    icon: ReceiptText,
    href: "/dashboard/expenses",
    action: "Anotar gasto",
    steps: [
      "Elegí en qué se fue: alquiler, sueldos, servicios, insumos u otro.",
      "Escribí el total pagado, con IVA incluido.",
      "Tocá Hoy, Ayer o Elegir fecha.",
    ],
    extra: (
      <p className="text-sm leading-6 text-muted-foreground">
        Si pagaste $121 con 21% de IVA, el IVA son $21 y el precio sin IVA, $100.
      </p>
    ),
  },
  {
    title: "Entender cómo va tu negocio",
    summary: "Entró, Salió y Quedó. Sin contabilidad.",
    icon: Landmark,
    href: "/dashboard/finanzas",
    action: "Ver mi resumen",
    steps: [
      "Entró: lo que cobraste por tus ventas.",
      "Salió: gastos anotados y compras a proveedores.",
      "Quedó: lo que vendiste menos lo que gastaste.",
    ],
  },
];

const faqs = [
  {
    category: "Mi stock",
    questions: [
      {
        q: "¿Cómo agrego un producto?",
        a: "Andá a Mi stock y tocá “Agregar producto”. Escribí el nombre, cuántas unidades tenés y el precio. El código lo generamos nosotros; si escaneás un código de barras, usamos ese.",
      },
      {
        q: "¿Qué significan los colores del stock?",
        a: "Rojo: se acaba o ya no queda. Amarillo: hay pocos y conviene pedir más. Verde: hay suficiente.",
      },
      {
        q: "¿Cómo traigo mi lista de una planilla?",
        a: "En Mi stock tocá “Traer mi lista”. Subí tu Excel o CSV y seguí las indicaciones. Si una fila tiene un problema, te decimos cuál es, sin códigos raros.",
      },
      {
        q: "¿Puedo corregir una cantidad?",
        a: "Buscá el producto y tocá el − o el +. Si te pasaste, tocá Deshacer.",
      },
    ],
  },
  {
    category: "Vender",
    questions: [
      {
        q: "¿Cómo cobro una venta?",
        a: "En Vender, sumá los productos al carrito, elegí cómo te pagaron y tocá Cobrar. Si hiciste un descuento, también podés cargarlo ahí.",
      },
      {
        q: "¿Cómo escaneo un código de barras?",
        a: "En Vender, tocá el botón de la cámara y aceptá el permiso. En iPhone abrí la página desde Safari; en Android funciona con Chrome o con la app instalada.",
      },
      {
        q: "¿Qué es abrir y cerrar la caja?",
        a: "Es anotar cuánto efectivo hay al empezar y al terminar el día. Ztocky calcula la diferencia para que sepas si sobró o faltó.",
      },
      {
        q: "¿Cómo hago una devolución?",
        a: "En Devoluciones elegí la venta, marcá los productos que vuelven y confirmá. El stock vuelve a sumarse solo.",
      },
    ],
  },
  {
    category: "Gastos y números",
    questions: [
      {
        q: "¿Cómo anoto un gasto?",
        a: "Entrá a Gastos y tocá “Anotar gasto”. Contás en qué se fue, cuánto pagaste y cuándo. Si querés agregar IVA o método de pago, está en “Más opciones”.",
      },
      {
        q: "¿Qué significan Entró, Salió y Quedó?",
        a: "Entró es lo que cobraste. Salió es lo que gastaste. Quedó es la diferencia. No necesitás saber contabilidad para leerlo.",
      },
      {
        q: "¿Cómo sé si algo se va a acabar?",
        a: "Mirá el semáforo en Mi stock o las alertas. Te avisamos con “Se te acaba” o “Hay pocos” para que puedas reponer a tiempo.",
      },
    ],
  },
  {
    category: "Mi negocio y mi equipo",
    questions: [
      {
        q: "¿Qué es mi negocio?",
        a: "Es tu espacio: ahí quedan los productos, ventas, gastos y las personas que trabajan con vos. Si tenés más de un local, podés crear uno por cada uno.",
      },
      {
        q: "¿Cómo invito a alguien?",
        a: "Abrí el menú con tu nombre → Mi equipo. Escribí su email, elegí el rol en palabras y mandá la invitación.",
      },
      {
        q: "¿Dónde veo mi plan?",
        a: "En el menú de tu usuario → Configuración. Ahí ves el plan, los días que te quedan de prueba y el estado de la suscripción.",
      },
      {
        q: "¿Qué pasa si se me vence la prueba?",
        a: "Puede seguir viendo y descargando todo, pero no cargar cambios. Tus datos no se pierden.",
      },
    ],
  },
  {
    category: "Tu cuenta",
    questions: [
      {
        q: "¿Cómo cambio mi contraseña?",
        a: "Entrá al menú con tu nombre → Configuración y buscá “Cambiar contraseña”.",
      },
      {
        q: "¿Puedo usar Ztocky en el celular?",
        a: "Sí. Abrí la página en el navegador del celular y agregala a la pantalla de inicio. Se usa como una app.",
      },
      {
        q: "¿Por qué no me llegan los avisos por email?",
        a: "Revisá que tu email esté confirmado y que las alertas tengan activado el envío por email. Los avisos dentro de la app funcionan igual.",
      },
    ],
  },
];

const categoryIcon: Record<string, ElementType> = {
  "Mi stock": Package,
  "Vender": ShoppingCart,
  "Gastos y números": Landmark,
  "Mi negocio y mi equipo": Store,
  "Tu cuenta": ShieldCheck,
};

export default function HelpPage() {
  const [openStep, setOpenStep] = useState<number | null>(0);
  const [openFaq, setOpenFaq] = useState<string | null>(null);

  return (
    <div className="mx-auto max-w-4xl space-y-8 animate-fade-in">
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
          <HelpCircle className="h-7 w-7 text-primary" aria-hidden />
        </div>
        <h1 className="page-title text-2xl font-bold tracking-tight sm:text-3xl">Centro de ayuda</h1>
        <p className="mx-auto mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
          Todo junto y en orden: qué hacer paso a paso y las preguntas que más nos llegan.
        </p>
      </div>

      <section aria-labelledby="primeros-pasos">
        <div className="mb-3">
          <h2 id="primeros-pasos" className="text-xl font-bold">Primeros pasos</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Cinco tareas que vas a hacer seguido. Abrí una, leé tres líneas y volvé a tu trabajo.
          </p>
        </div>
        <div className="space-y-3">
          {FIRST_STEPS.map((step, index) => {
            const Icon = step.icon;
            const expanded = openStep === index;

            return (
              <div
                key={step.title}
                className="overflow-hidden rounded-2xl border border-border bg-card transition hover:border-primary/30"
              >
                <button
                  type="button"
                  onClick={() => setOpenStep(expanded ? null : index)}
                  aria-expanded={expanded}
                  className="flex w-full items-center gap-4 px-4 py-4 text-left sm:px-5"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Paso {index + 1}</span>
                    <span className="block text-base font-bold">{step.title}</span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">{step.summary}</span>
                  </span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`}
                    aria-hidden
                  />
                </button>

                {expanded && (
                  <div className="border-t border-border px-4 py-4 sm:px-5">
                    <ol className="space-y-2">
                      {step.steps.map((text, stepIndex) => (
                        <li key={text} className="flex gap-3 text-sm leading-6 text-foreground/85">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                            {stepIndex + 1}
                          </span>
                          <span>{text}</span>
                        </li>
                      ))}
                    </ol>
                    {step.extra && <div className="mt-4 rounded-xl bg-muted/40 p-4">{step.extra}</div>}
                    <Link
                      href={step.href}
                      className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary-dark"
                    >
                      {step.action}
                      <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-primary" aria-hidden />
            Preguntas frecuentes
          </CardTitle>
          <CardDescription>Tocá la pregunta que quieras ver.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {faqs.map((group) => {
            const Icon = categoryIcon[group.category] ?? Package;
            return (
              <div key={group.category}>
                <div className="mb-2 flex items-center gap-2">
                  <div className="flex h-6 w-6 items-center justify-center rounded-md bg-primary/10">
                    <Icon className="h-3.5 w-3.5 text-primary" aria-hidden />
                  </div>
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{group.category}</h3>
                </div>
                <div className="space-y-2">
                  {group.questions.map((fq) => {
                    const key = `${group.category}-${fq.q}`;
                    const isOpen = openFaq === key;
                    return (
                      <div key={key} className="overflow-hidden rounded-xl border border-border/70">
                        <button
                          type="button"
                          onClick={() => setOpenFaq(isOpen ? null : key)}
                          aria-expanded={isOpen}
                          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium transition-colors hover:bg-muted/40"
                        >
                          {fq.q}
                          <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} aria-hidden />
                        </button>
                        {isOpen && (
                          <div className="border-t border-border/60 bg-muted/20 px-4 py-3 text-sm leading-relaxed text-foreground/80">
                            {fq.a}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <section className="rounded-2xl border border-primary/15 bg-primary-light/40 p-6 text-center">
        <MessageSquare className="mx-auto h-6 w-6 text-primary" aria-hidden />
        <h2 className="mt-2 text-lg font-bold">¿No encontrás lo que buscás?</h2>
        <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted-foreground">
          Contanos qué pasó o qué necesitás. Escribilo como se lo contarías a una persona.
        </p>
        <Link
          href="/dashboard/feedback"
          className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white shadow-sm shadow-primary/20 transition hover:bg-primary-dark"
        >
          Reportar un problema
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </section>

      <p className="text-center text-sm leading-6 text-muted-foreground">
        Si el texto se ve chico: abrí el menú con tu nombre y activá <strong className="font-semibold text-foreground">“Texto grande”</strong>.
      </p>
    </div>
  );
}
