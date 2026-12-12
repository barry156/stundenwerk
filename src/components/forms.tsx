"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import { useFormStatus } from "react-dom";
import { Button, type ButtonVariant } from "./ui";

export type ActionState = {
  ok?: boolean;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
  /** Einladungs-Token, wird einmalig als Link angezeigt */
  token?: string;
};

export const initialState: ActionState = {};

type FormAction = (state: ActionState, formData: FormData) => Promise<ActionState>;

/**
 * Wie useActionState, aber per onSubmit: React setzt Formulare nach einer Action sonst
 * immer zurück – auch bei Validierungsfehlern, dann wären die Eingaben weg.
 * Mit resetOnSuccess wird das Formular nur nach erfolgreichem Speichern geleert.
 */
export function useActionForm(
  action: FormAction,
  { resetOnSuccess = false, onSuccess }: { resetOnSuccess?: boolean; onSuccess?: () => void } = {},
) {
  const [state, dispatch, pending] = useActionState(action, initialState);
  const formRef = useRef<HTMLFormElement>(null);
  const onSuccessRef = useRef(onSuccess);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
  });

  useEffect(() => {
    if (!state.ok) return;
    if (resetOnSuccess) formRef.current?.reset();
    onSuccessRef.current?.();
  }, [state, resetOnSuccess]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return { state, pending, formProps: { ref: formRef, onSubmit } };
}

export function SubmitButton({
  children,
  pendingText,
  variant = "primary",
  size = "md",
  className,
  pending: pendingProp,
}: {
  children: React.ReactNode;
  pendingText?: string;
  variant?: ButtonVariant;
  size?: "sm" | "md";
  className?: string;
  /** für Formulare mit useActionForm (useFormStatus kennt nur action={…}) */
  pending?: boolean;
}) {
  const status = useFormStatus();
  const pending = pendingProp ?? status.pending;
  return (
    <Button type="submit" variant={variant} size={size} disabled={pending} className={className}>
      {pending ? (pendingText ?? "Wird gespeichert …") : children}
    </Button>
  );
}

export function FormMessage({ state }: { state: ActionState }) {
  if (state.error) {
    return (
      <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
        {state.error}
      </p>
    );
  }
  if (state.message) {
    return (
      <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
        {state.message}
      </p>
    );
  }
  return null;
}

/** Props für ein Eingabefeld mit möglichem Fehler (aria-invalid + aria-describedby). */
export function errorProps(state: ActionState, name: string, id = name) {
  const error = state.fieldErrors?.[name];
  return error ? { "aria-invalid": true, "aria-describedby": `${id}-error` } : {};
}
