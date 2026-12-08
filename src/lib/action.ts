/** Resultado de una server action: nada si salió bien, o un mensaje de error para mostrar. */
export type ActionResult = { error: string } | undefined | void;

export function fail(e: { message: string } | string): { error: string } {
  if (typeof e === "string") return { error: e };
  return { error: `No se pudo guardar: ${e.message}` };
}
