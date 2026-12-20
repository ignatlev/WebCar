"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";

import { inputClass } from "./styles";

export { inputClass };

type FieldProps = {
  label: string;
  error?: string;
  hint?: string;
  className?: string;
  children: (id: string, describedBy: string | undefined) => ReactNode;
  required?: boolean;
};

export function Field({ label, error, hint, className, children, required }: FieldProps) {
  const id = useId();
  const msgId = `${id}-msg`;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-xs font-medium text-muted">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </label>
      {children(id, error || hint ? msgId : undefined)}
      {error ? (
        <p id={msgId} className="text-xs text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={msgId} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type Base = { label: string; error?: string; hint?: string; wrapperClassName?: string };

export function TextField({ label, error, hint, wrapperClassName, className, required, ...rest }: Base & ComponentProps<"input">) {
  return (
    <Field label={label} error={error} hint={hint} className={wrapperClassName} required={required}>
      {(id, describedBy) => (
        <input id={id} aria-invalid={!!error} aria-describedby={describedBy} required={required} className={cn(inputClass, className)} {...rest} />
      )}
    </Field>
  );
}

export function SelectField({
  label,
  error,
  hint,
  wrapperClassName,
  className,
  children,
  required,
  ...rest
}: Base & ComponentProps<"select">) {
  return (
    <Field label={label} error={error} hint={hint} className={wrapperClassName} required={required}>
      {(id, describedBy) => (
        <select id={id} aria-invalid={!!error} aria-describedby={describedBy} required={required} className={cn(inputClass, "pr-8", className)} {...rest}>
          {children}
        </select>
      )}
    </Field>
  );
}

export function TextAreaField({ label, error, hint, wrapperClassName, className, required, ...rest }: Base & ComponentProps<"textarea">) {
  return (
    <Field label={label} error={error} hint={hint} className={wrapperClassName} required={required}>
      {(id, describedBy) => (
        <textarea
          id={id}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          required={required}
          className={cn(inputClass, "h-auto min-h-24 py-2.5", className)}
          {...rest}
        />
      )}
    </Field>
  );
}
