// Cabecera de las pantallas de acceso.
export default function MarcaAuth({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="mb-6">
      <p className="flex items-baseline gap-2">
        <span className="font-display text-3xl font-bold tracking-tight text-tinta">faro</span>
        <span className="text-sm text-tenue">para freelance</span>
      </p>
      <h1 className="h2 mt-6">{titulo}</h1>
      <p className="text-sm text-tenue mt-1">{texto}</p>
    </div>
  );
}
