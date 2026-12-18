"use client";

import { forwardRef, useId } from "react";

import { cn } from "@/lib/utils";

interface FieldProps {
  label: React.ReactNode;
  hint?: React.ReactNode;
  hintClassName?: string;
  error?: string | null;
  required?: boolean;
  className?: string;
  children: (inputProps: {
    id: string;
    "aria-invalid": boolean;
    "aria-describedby": string | undefined;
  }) => React.ReactNode;
}

/** Etiqueta, ayuda y error asociados al control con htmlFor / aria-describedby. */
export function Field({
  label,
  hint,
  hintClassName,
  error,
  required = false,
  className,
  children,
}: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null]
    .filter(Boolean)
    .join(" ") || undefined;

  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-semibold text-foreground">
        {label}
        {required && <span className="ml-1 text-danger">*</span>}
      </label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": describedBy })}
      {hint && !error && (
        <p id={hintId} className={cn("text-sm leading-6 text-muted-foreground", hintClassName)}>
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Select con el mismo aspecto y foco que Input. */
export const Select = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...props }, ref) {
    return (
      <select
        ref={ref}
        className={cn(
          "h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary-light/70",
          className,
        )}
        {...props}
      >
        {children}
      </select>
    );
  },
);

/** Textarea con el mismo aspecto y foco que Input. */
export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return (
      <textarea
        ref={ref}
        className={cn(
          "min-h-[96px] w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary-light/70",
          className,
        )}
        {...props}
      />
    );
  },
);
