import { redirect } from "next/navigation";
import { usuarioActual } from "@/lib/auth";
import { db } from "@/lib/db";
import { FormLogin } from "@/components/FormAuth";
import MarcaAuth from "@/components/MarcaAuth";

export default async function Login() {
  if (await usuarioActual()) redirect("/");
  if ((await db.usuario.count()) === 0) redirect("/registro"); // aún no hay ninguna cuenta
  return (
    <div className="panel p-8 w-full max-w-sm">
      <MarcaAuth titulo="Inicia sesión" texto="Tus proyectos, presupuestos y facturas, en orden." />
      <FormLogin />
    </div>
  );
}
