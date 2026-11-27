import { redirect } from "next/navigation";
import { usuarioActual } from "@/lib/auth";
import { db } from "@/lib/db";
import { FormRegistro } from "@/components/FormAuth";
import MarcaAuth from "@/components/MarcaAuth";

export default async function Registro() {
  if (await usuarioActual()) redirect("/");
  const primera = (await db.usuario.count()) === 0;
  return (
    <div className="panel p-8 w-full max-w-sm">
      <MarcaAuth titulo="Crea tu cuenta" texto="Gratis. Tus datos solo los ves tú." />
      <FormRegistro primera={primera} />
    </div>
  );
}
