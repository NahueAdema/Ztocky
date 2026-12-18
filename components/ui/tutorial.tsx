"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Lightbulb, X } from "lucide-react";

import { cn } from "@/lib/utils";

const STORAGE_KEY = "ztocky-tutorial-v1";

type TutorialContextValue = {
  ready: boolean;
  isStepDone: (step: string) => boolean;
  dismiss: (step: string) => void;
};

const TutorialContext = createContext<TutorialContextValue | null>(null);

export function TutorialProvider({ children }: { children: React.ReactNode }) {
  const [completed, setCompleted] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
      if (Array.isArray(stored)) {
        setCompleted(stored.filter((item): item is string => typeof item === "string"));
      }
    } catch {
      // Si el almacenamiento está corrupto, arrancamos de cero.
    } finally {
      // Mostramos los consejos recién después de leer lo que la persona ya cerró.
      // Así no parpadean al abrir la página.
      setReady(true);
    }
  }, []);

  const value = useMemo<TutorialContextValue>(() => ({
    ready,
    isStepDone: (step) => completed.includes(step),
    dismiss: (step) => {
      if (completed.includes(step)) return;
      const next = [...completed, step];
      setCompleted(next);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Modo privado: igual funciona durante la sesión.
      }
    },
  }), [completed, ready]);

  return <TutorialContext.Provider value={value}>{children}</TutorialContext.Provider>;
}

export function useTutorial(): TutorialContextValue {
  const context = useContext(TutorialContext);
  if (!context) throw new Error("useTutorial debe usarse dentro de TutorialProvider");
  return context;
}

interface TutorialTipProps {
  step: string;
  title: string;
  children: React.ReactNode;
  className?: string;
}

/** Consejo breve: una frase, una X y no vuelve a aparecer. */
export function TutorialTip({ step, title, children, className }: TutorialTipProps) {
  const { ready, isStepDone, dismiss } = useTutorial();
  if (!ready || isStepDone(step)) return null;

  return (
    <div className={cn("mb-5 flex items-start gap-3 rounded-xl border border-primary/15 bg-primary-light/30 px-4 py-3 text-sm leading-6 text-foreground/80", className)}>
      <Lightbulb className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden />
      <p className="min-w-0 flex-1">
        <strong className="font-bold text-primary">{title}.</strong> {children}
      </p>
      <button
        type="button"
        onClick={() => dismiss(step)}
        aria-label="Cerrar consejo"
        className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-primary/70 transition hover:bg-primary/10 hover:text-primary"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
