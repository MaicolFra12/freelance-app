"use client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

// Campo de contraseña con el botón del ojo para mostrar u ocultar lo escrito.
export default function CampoContrasena(props: {
  id: string;
  name: string;
  autoComplete: "current-password" | "new-password";
  minLength?: number;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        id={props.id}
        name={props.name}
        type={visible ? "text" : "password"}
        autoComplete={props.autoComplete}
        minLength={props.minLength}
        required
        className="campo pr-11"
        // Evita que el corrector o el autocompletado cambien la contraseña al hacerla visible
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
        aria-pressed={visible}
        aria-controls={props.id}
        title={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-tenue hover:text-tinta focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-azul"
      >
        {visible ? <EyeOff size={18} strokeWidth={1.8} /> : <Eye size={18} strokeWidth={1.8} />}
      </button>
    </div>
  );
}
