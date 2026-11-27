"use client";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";

const eur = (n: number) => new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);

export default function GraficoMensual({ datos }: { datos: { mes: string; ingresos: number; gastos: number }[] }) {
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={datos} barGap={2}>
          <CartesianGrid vertical={false} stroke="#DCE2E7" />
          <XAxis dataKey="mes" tickLine={false} axisLine={false} fontSize={12} stroke="#6B7884" />
          <YAxis tickLine={false} axisLine={false} fontSize={12} stroke="#6B7884" tickFormatter={(v) => `${Math.round(v / 1000)}k`} width={36} />
          <Tooltip formatter={(v: number) => eur(v)} cursor={{ fill: "#EEF1F3" }} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="ingresos" name="Facturado (base)" fill="#2457D6" radius={[3, 3, 0, 0]} />
          <Bar dataKey="gastos" name="Gastos deducibles" fill="#B26A00" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
