"use client";

import { useActionState, useEffect, useRef } from "react";
import type { FormState } from "@/lib/action-state";

export function ActionForm({
  action, children, className,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  children: React.ReactNode;
  className?: string;
}) {
  const [state, formAction] = useActionState(action, {} as FormState);
  const formRef = useRef<HTMLFormElement>(null);
  const snapshot = useRef<Record<string, string>>({});

  function capture(form: HTMLFormElement) {
    const values: Record<string, string> = {};
    for (const [k, v] of new FormData(form).entries()) if (typeof v === "string") values[k] = v;
    snapshot.current = values;
  }

  // After a failed submit, React resets the form. Put back what the user typed.
  useEffect(() => {
    if (!state.error) return;
    const form = formRef.current;
    if (!form) return;
    const t = setTimeout(() => {
      const snap = snapshot.current;
      for (const el of Array.from(form.elements)) {
        if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) continue;
        if (!el.name || el.type === "password" || el.type === "file" || el.type === "hidden") continue;
        const v = snap[el.name];
        if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
          el.checked = v !== undefined && (el.type === "checkbox" || el.value === v);
        } else if (v !== undefined) {
          el.value = v;
        }
      }
    }, 0);
    return () => clearTimeout(t);
  }, [state]);

  return (
    <form ref={formRef} action={formAction} onSubmit={(e) => capture(e.currentTarget)} className={className}>
      {children}
      {state.error && <p role="alert" className="mt-1 block text-sm text-destructive">{state.error}</p>}
      {state.secret && (
        <p role="status" className="mt-1 block rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-sm text-amber-900">
          Shown once: <code className="select-all font-semibold">{state.secret}</code>
        </p>
      )}
      {state.success && <p role="status" className="mt-1 block text-sm text-emerald-600">{state.success}</p>}
    </form>
  );
}
