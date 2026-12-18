import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  MailCheck,
  ShieldCheck,
  Store,
  TrendingDown,
  ShoppingCart,
  Wallet,
  Camera,
  CreditCard,
  Receipt,
  Sparkles,
  ClipboardList,
  LineChart,
  type LucideIcon,
} from "lucide-react";

import { getCurrentUser } from "@/lib/auth";
import { AppInstallSection } from "@/components/landing/app-install-section";
import { LandingHeader } from "@/components/landing/landing-header";

interface Feature {
  icon: LucideIcon;
  title: string;
  text: string;
  accent: string;
}

const FEATURES: Feature[] = [
  {
    icon: Store,
    title: "Stock bajo control",
    text: "Recibí alertas antes de quedarte sin mercadería y sabé qué reponer en el momento justo.",
    accent: "bg-success-light text-success",
  },
  {
    icon: TrendingDown,
    title: "Compras más inteligentes",
    text: "Compará proveedores, precios y tiempos de entrega para comprar mejor y cuidar tu margen.",
    accent: "bg-sky-light text-sky",
  },
  {
    icon: ShoppingCart,
    title: "Órdenes en minutos",
    text: "Creá y enviá órdenes de compra desde un solo lugar, sin planillas ni mensajes perdidos.",
    accent: "bg-indigo-light text-indigo",
  },
  {
    icon: BarChart3,
    title: "Respuestas para tu día a día",
    text: "Consultá qué conviene comprar o qué productos se mueven más y obtené respuestas claras basadas en tu negocio.",
    accent: "bg-warning-light text-warning",
  },
];

const STEPS = [
  {
    icon: ClipboardList,
    title: "Cargá tu negocio",
    text: "Importá tus productos y proveedores en minutos. Podés empezar con un CSV o cargarlo a mano.",
  },
  {
    icon: Sparkles,
    title: "Ztocky organiza todo",
    text: "El sistema detecta stock bajo, movimientos y oportunidades para que no tengas que revisar todo vos.",
  },
  {
    icon: LineChart,
    title: "Tomá mejores decisiones",
    text: "Sabé qué comprar, cuándo y a quién, con información clara para vender más y perder menos.",
  },
];

const BENEFITS = [
  "Alertas cuando un producto necesita reposición.",
  "Recomendaciones basadas en el historial de tu negocio.",
  "Identificación de productos con baja rotación.",
  "Importación sencilla de listas de precios mediante archivos CSV.",
];

function FeatureCard({ icon: Icon, title, text, accent }: Feature) {
  return (
    <article className="group relative flex flex-col gap-4 rounded-2xl border border-border bg-card-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md">
      <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${accent}`}>
        <Icon className="h-5 w-5" aria-hidden />
      </div>
      <div>
        <h3 className="text-base font-semibold text-card-foreground">{title}</h3>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p>
      </div>
      <span className="absolute inset-x-6 bottom-0 h-[2px] scale-x-0 rounded-full bg-primary transition-transform duration-300 group-hover:scale-x-100" />
    </article>
  );
}

export default async function Home() {
  const user = await getCurrentUser();

  const mainHref = user
    ? user.globalRole === "SUPER_ADMIN" ? "/admin" : "/dashboard"
    : "/login";

  return (
    <main className="min-h-screen bg-background text-foreground antialiased">
      {/* ── HERO ───────────────────────────────────────────────────────────── */}
      <section id="inicio" className="relative min-h-[100svh] overflow-hidden bg-[#0b1a19] text-white">
        {/* Mobile background (no photo) */}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-[#081515] via-[#103a38] to-[#0b1a19] md:hidden" />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_55%_at_20%_20%,rgba(3,135,134,0.38),transparent)] md:hidden" />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_45%_45%_at_80%_70%,rgba(94,234,212,0.14),transparent)] md:hidden" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.12] md:hidden"
          style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.10) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.10) 1px,transparent 1px)", backgroundSize: "44px 44px" }}
        />

        {/* Desktop full-bleed background image */}
        <div className="absolute inset-0 hidden md:block">
          <Image
            src="/banner-hero-v2.png"
            alt="Persona usando Ztocky para gestionar su negocio desde una tablet"
            fill
            priority
            className="object-cover object-[center_35%]"
            sizes="100vw"
          />
        </div>

        {/* Translucent overlays for desktop photo readability */}
        <div aria-hidden className="absolute inset-0 hidden bg-gradient-to-r from-[#0b1a19]/90 via-[#0b1a19]/60 to-[#0b1a19]/15 md:block" />
        <div aria-hidden className="absolute inset-0 hidden bg-gradient-to-t from-[#0b1a19]/75 via-transparent to-[#0b1a19]/35 md:block" />
        <div aria-hidden className="absolute inset-0 hidden bg-primary/10 mix-blend-soft-light md:block" />

        <div className="relative z-20">
          <LandingHeader user={user} variant="dark" />
        </div>

        <div className="relative z-10 mx-auto flex min-h-[calc(100svh-120px)] max-w-7xl items-center px-5 pb-16 pt-6 sm:px-8 sm:pb-20 lg:pb-24">
          <div className="max-w-2xl">
            <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-white/90 backdrop-blur-md">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#5eead4]" />
              Pensado para quienes hacen crecer su negocio
            </span>

            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl xl:text-[3.6rem]">
              Tu negocio, claro y bajo control.
              <span className="mt-2 block text-[#7de7e5]">Sin complicaciones.</span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-7 text-white/80 sm:text-lg">
              Ztocky reúne tu stock, tus ventas y tus proveedores en un solo lugar.
              Así sabés qué tenés, qué falta y qué conviene hacer, con la tranquilidad de tomar decisiones con información real.
            </p>

            <ul className="mt-7 space-y-3">
              {[
                "Sabé qué productos reponer antes de perder una venta.",
                "Entendé cómo va tu negocio con números claros.",
                "Ahorrá tiempo en tareas de todos los días.",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-white/90 sm:text-base">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#5eead4]" aria-hidden />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link
                href={mainHref}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-8 text-sm font-bold !text-white shadow-lg shadow-primary/40 transition-all duration-200 hover:bg-primary-dark hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b1a19]"
              >
                {user ? "Ir al dashboard" : "Probar gratis"}
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              {!user && (
                <Link
                  href="/login?mode=register"
                  className="inline-flex h-12 items-center gap-2 rounded-full border border-white/30 bg-white/10 px-8 text-sm font-bold text-white backdrop-blur-md transition-colors duration-150 hover:bg-white/20"
                >
                  Crear cuenta
                </Link>
              )}
            </div>

            <p className="mt-4 text-xs font-medium text-white/60">
              Gratis para empezar · Sin tarjeta · Configuración en minutos
            </p>
          </div>
        </div>

        <a
          href="#como-funciona"
          aria-label="Ver cómo funciona"
          className="absolute bottom-6 left-1/2 z-10 hidden -translate-x-1/2 animate-bounce text-white/60 transition hover:text-white lg:block"
        >
          <ChevronDown className="h-6 w-6" />
        </a>
      </section>

      {/* ── CÓMO FUNCIONA ─────────────────────────────────────────────────── */}
      <section id="como-funciona" className="border-b border-border bg-card-white">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-widest text-primary">Así de simple</p>
            <h2 className="mt-3 text-3xl font-bold text-foreground sm:text-4xl">
              Empezar es más fácil de lo que pensás.
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground">
              Ztocky está hecho para que te sientas cómodo desde el primer día, incluso si no te llevás bien con la tecnología.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <div key={step.title} className="relative rounded-2xl border border-border bg-background p-6">
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <step.icon className="h-5 w-5" aria-hidden />
                  </div>
                  <span className="text-xs font-bold uppercase tracking-wider text-primary/70">Paso {index + 1}</span>
                </div>
                <h3 className="text-lg font-semibold text-foreground">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FEATURES ──────────────────────────────────────────────────────── */}
      <section id="funcionalidades" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="mb-12 grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-primary">Todo lo que necesitás</p>
            <h2 className="mt-3 text-3xl font-bold text-foreground sm:text-4xl">
              Una herramienta que te acompaña en el día a día de tu negocio.
            </h2>
          </div>
          <p className="max-w-xl text-base leading-7 text-muted-foreground lg:justify-self-end">
            Stock, compras, ventas y caja conectados entre sí. Menos trabajo manual, más claridad para decidir y más tiempo para tus clientes.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (<FeatureCard key={f.title} {...f} />))}
        </div>
      </section>

      {/* ── PUNTO DE VENTA ─────────────────────────────────────────────────── */}
      <section id="punto-de-venta" className="border-y border-border bg-gradient-to-br from-primary/5 via-background to-primary/10">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-sm font-semibold uppercase tracking-widest text-primary">Punto de venta</p>
              <h2 className="mt-3 text-3xl font-bold text-foreground sm:text-4xl">
                Vendé rápido, cobrá fácil, controlá todo.
              </h2>
              <p className="mt-4 text-base leading-7 text-muted-foreground">
                Una caja moderna pensada para comercios. Escaneá productos con la cámara o un lector USB, elegí el método de pago y generá el ticket al instante. Sin complicaciones.
              </p>
              <ul className="mt-6 space-y-3">
                {[
                  { icon: Camera, text: "Escaneo con cámara o lector de código de barras" },
                  { icon: CreditCard, text: "4 métodos de pago: efectivo, tarjeta, transferencia y cuenta corriente" },
                  { icon: Receipt, text: "Tickets en PDF listos para imprimir o descargar" },
                  { icon: Wallet, text: "Control de caja con apertura, cierre y diferencia de efectivo" },
                ].map((item) => (
                  <li key={item.text} className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                      <item.icon className="h-3.5 w-3.5 text-primary" />
                    </div>
                    <span className="text-sm text-muted-foreground">{item.text}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/login?mode=register"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-all duration-200 hover:bg-primary/90 active:scale-[0.97]"
                >
                  Probar la caja gratis
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
            <div className="relative hidden lg:block">
              <div className="rounded-2xl border border-border bg-card-white p-6 shadow-xl">
                <div className="flex items-center gap-3 mb-5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white">
                    <Wallet className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground">Caja principal</p>
                    <p className="text-xs text-muted-foreground">Ticket #0042 · 24/07/2026 14:32</p>
                  </div>
                  <span className="ml-auto rounded-full bg-success-light px-2.5 py-0.5 text-[10px] font-bold text-success">COBRADO</span>
                </div>
                <div className="space-y-2 mb-4">
                  {[
                    { name: "Coca-Cola 500ml", qty: 2, price: 1500 },
                    { name: "Papel higiénico x4", qty: 1, price: 2800 },
                    { name: "Galletitas Chocolate", qty: 3, price: 900 },
                  ].map((item) => (
                    <div key={item.name} className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded bg-primary/10 text-[10px] font-bold text-primary">{item.qty}x</span>
                        <span className="text-sm text-foreground">{item.name}</span>
                      </div>
                      <span className="text-sm font-medium text-muted-foreground">${(item.price * item.qty).toLocaleString("es-AR")}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-border pt-3 space-y-1">
                  <div className="flex justify-between text-sm"><span className="text-muted-foreground">Subtotal</span><span className="font-medium">$10.100</span></div>
                  <div className="flex justify-between text-sm"><span className="text-muted-foreground">Descuento</span><span className="font-medium text-success">-$500</span></div>
                  <div className="flex justify-between text-base font-bold pt-1"><span>Total</span><span className="text-primary">$9.600</span></div>
                </div>
                <div className="mt-4 flex gap-2">
                  <span className="flex-1 rounded-lg bg-success-light py-2 text-center text-xs font-bold text-success">Efectivo</span>
                  <span className="flex-1 rounded-lg bg-muted py-2 text-center text-xs font-medium text-muted-foreground">Tarjeta</span>
                  <span className="flex-1 rounded-lg bg-muted py-2 text-center text-xs font-medium text-muted-foreground">Transfer.</span>
                  <span className="flex-1 rounded-lg bg-muted py-2 text-center text-xs font-medium text-muted-foreground">Cta Cte</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── APP ───────────────────────────────────────────────────────────── */}
      <AppInstallSection />

      {/* ── ABOUT ─────────────────────────────────────────────────────────── */}
      <section id="nosotros" className="border-y border-border bg-card-white">
        <div className="mx-auto grid max-w-7xl gap-14 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-primary">Nuestra misión</p>
            <h2 className="mt-3 text-3xl font-bold text-foreground sm:text-4xl">
              Queremos que administrar tu negocio sea más simple.
            </h2>
            <p className="mt-5 text-base leading-7 text-muted-foreground">
              Sabemos que gestionar un negocio implica tomar decisiones todos los días. Nuestro objetivo es ayudarte a hacerlo con más tranquilidad, reuniendo la información importante en un solo lugar y transformándola en recomendaciones claras para que puedas dedicar más tiempo a hacer crecer tu negocio.
            </p>
            <Link href="/nosotros" className="mt-6 inline-flex h-10 items-center gap-2 rounded-full border border-primary/30 bg-card-white px-5 text-sm font-semibold text-primary transition-all duration-200 hover:bg-primary/5 hover:border-primary active:scale-[0.97]">
              Conocé nuestra historia <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {BENEFITS.map((item) => (
              <div key={item} className="flex items-start gap-3 rounded-xl border border-border bg-background p-4">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
                <p className="text-sm font-medium leading-6 text-foreground">{item}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ───────────────────────────────────────────────────────────── */}
      <section id="contacto" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="relative overflow-hidden rounded-2xl bg-soft-teal p-8 sm:p-12">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_80%_at_90%_50%,rgba(3,135,134,0.20),transparent)]" />
          <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-lg">
              <p className="text-sm font-semibold uppercase tracking-widest text-primary">Empezá cuando quieras</p>
              <h2 className="mt-2 text-2xl font-bold text-foreground sm:text-3xl">
                Dale a tu negocio la claridad que necesita.
              </h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground/80">
                Creá tu cuenta y empezá a organizar tus compras, ventas y stock desde un único lugar. Simple, cercano y pensado para acompañarte desde el primer día.
              </p>
            </div>
            <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
              <Link href={mainHref} className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary px-7 text-sm font-bold !text-white shadow-lg shadow-primary/40 transition-colors hover:bg-primary-dark hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                <MailCheck className="h-4 w-4" aria-hidden />
                {user ? "Abrir dashboard" : "Crear mi cuenta gratis"}
              </Link>
              {!user && (
                <Link href="/login" className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-primary/25 bg-card-white/60 px-7 text-sm font-bold text-foreground backdrop-blur-sm transition-colors hover:bg-card-white/90">
                  Ya tengo cuenta
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── FOOTER ────────────────────────────────────────────────────────── */}
      <footer className="border-t border-border px-5 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 text-sm text-muted-foreground sm:flex-row sm:justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden />
            <span>Ztocky — ayudándote a tomar mejores decisiones para tu negocio.</span>
          </div>
          <nav aria-label="Pie de página" className="flex items-center gap-6 text-xs">
            <a href="#inicio" className="transition-colors hover:text-primary">Inicio</a>
            <a href="#como-funciona" className="transition-colors hover:text-primary">Cómo funciona</a>
            <a href="#funcionalidades" className="transition-colors hover:text-primary">Funcionalidades</a>
            <a href="#punto-de-venta" className="transition-colors hover:text-primary">Punto de Venta</a>
            <a href="#aplicacion" className="transition-colors hover:text-primary">App</a>
            <Link href="/nosotros" className="transition-colors hover:text-primary">Nosotros</Link>
          </nav>
        </div>
      </footer>
    </main>
  );
}
