"use client";

import { useState } from "react";

/** Botón discreto que muestra un ejemplo cuando el campo técnico confunde. */
export function ExampleHint({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);

  return (
    <span className="mt-1 block text-sm">
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        aria-expanded={visible}
        className="font-semibold text-primary underline decoration-primary/30 underline-offset-2"
      >
        {visible ? "Ocultar ejemplo" : "Ver ejemplo"}
      </button>
      {visible && <span className="ml-2 text-muted-foreground">{children}</span>}
    </span>
  );
}
