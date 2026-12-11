import type { Metadata } from "next";
import { Wordmark } from "@/components/Wordmark";
import { login } from "./actions";

export const metadata: Metadata = { title: "entrehilos · Acceso", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  return (
    <div className="flex min-h-screen items-center justify-center bg-fucsia px-4">
      <form action={login} className="card w-full max-w-sm p-8">
        <div className="mb-1 text-center text-5xl">
          <Wordmark />
        </div>
        <p className="mb-6 text-center font-hand text-lavanda">gestión interna</p>
        <label className="label" htmlFor="email">Correo</label>
        <input className="input mb-3" id="email" name="email" type="email" required autoComplete="email" />
        <label className="label" htmlFor="password">Contraseña</label>
        <input className="input mb-4" id="password" name="password" type="password" required autoComplete="current-password" />
        {error && <p className="mb-3 text-sm text-red-600">Correo o contraseña incorrectos.</p>}
        <button className="btn-primary w-full">Entrar</button>
      </form>
    </div>
  );
}
