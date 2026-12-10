"use client";
import { useFormStatus } from "react-dom";

export function PayButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="btn-primary w-full py-3 text-base disabled:opacity-60">
      {pending ? "Abriendo pago seguro…" : label}
    </button>
  );
}
