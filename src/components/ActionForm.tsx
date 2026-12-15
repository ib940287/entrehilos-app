"use client";
import { useRef, useState } from "react";
import { toast } from "./toast";

type Action = (fd: FormData) => Promise<unknown>;
type Alt = { action: Action; success: string; confirm?: string };

function isRedirect(e: unknown) {
  const d = (e as { digest?: string })?.digest;
  return typeof d === "string" && d.startsWith("NEXT_REDIRECT");
}

function textOf(r: unknown, key: "notice" | "warn"): string | null {
  const v = r && typeof r === "object" ? (r as Record<string, unknown>)[key] : null;
  return typeof v === "string" ? v : null;
}

function errorOf(r: unknown): string | null {
  if (r && typeof r === "object" && "error" in r && typeof (r as { error: unknown }).error === "string") {
    return (r as { error: string }).error;
  }
  return null;
}

/**
 * Formulario que llama a una server action y muestra un aviso ("Guardado") o el error.
 * Botones con name="intent" value="<clave>" usan la acción de `alt[clave]` (ej. eliminar).
 * Los formularios de edición conservan sus valores; los de creación (`resetOnSuccess`) se limpian.
 */
export function ActionForm({
  action, success = "Guardado", confirm: confirmText, alt, className, children, resetOnSuccess = false, onSuccess,
}: {
  action: Action; success?: string; confirm?: string; alt?: Record<string, Alt>;
  className?: string; children: React.ReactNode; resetOnSuccess?: boolean; onSuccess?: () => void;
}) {
  const [pending, setPending] = useState(false);
  const allowReset = useRef(false);

  function pick(intent: unknown): Alt {
    return (typeof intent === "string" && alt?.[intent]) || { action, success, confirm: confirmText };
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const chosen = pick(submitter?.name === "intent" ? submitter.value : null);
    if (chosen.confirm && !window.confirm(chosen.confirm)) {
      e.preventDefault();
      return;
    }
    setPending(true);
  }

  async function run(fd: FormData) {
    const chosen = pick(fd.get("intent"));
    allowReset.current = false;
    try {
      const result = await chosen.action(fd);
      const err = errorOf(result);
      if (err) toast(err, "error");
      else {
        toast(chosen.success);
        const notice = textOf(result, "notice");
        const warn = textOf(result, "warn");
        if (notice) toast(notice);
        if (warn) toast(warn, "error");
        allowReset.current = resetOnSuccess;
        onSuccess?.();
      }
    } catch (e) {
      if (isRedirect(e)) {
        // La acción redirigió (ej. pedido creado): el aviso sigue visible en la página nueva
        toast(chosen.success);
        throw e;
      }
      // No sabemos si el servidor alcanzó a guardar: a veces sí guardó y lo que falló fue la respuesta.
      console.error("ActionForm:", e);
      const detail = e instanceof Error && e.message ? ` (${e.message.slice(0, 120)})` : "";
      toast(`No se pudo confirmar el guardado${detail}. Recarga la página para ver si quedó; si no, intenta de nuevo.`, "error");
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      action={run}
      onSubmit={onSubmit}
      // React limpia el formulario después de cada acción; solo lo permitimos en formularios de creación que salieron bien
      onReset={(e) => {
        if (!allowReset.current) e.preventDefault();
      }}
      data-pending={pending || undefined}
      aria-busy={pending}
      className={`${className ?? ""} transition-opacity data-[pending]:pointer-events-none data-[pending]:opacity-60`}
    >
      {children}
    </form>
  );
}
