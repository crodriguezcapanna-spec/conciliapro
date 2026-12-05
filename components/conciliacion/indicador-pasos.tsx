import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

export type Paso = 1 | 2 | 3 | 4

const PASOS: { n: Paso; titulo: string; detalle: string }[] = [
  { n: 1, titulo: "Cargar archivos", detalle: "Seguimiento y Finanzas" },
  { n: 2, titulo: "Resultados", detalle: "KPIs y hallazgos" },
  { n: 3, titulo: "Decisiones", detalle: "Repetidas y provisiones" },
  { n: 4, titulo: "Salidas", detalle: "Excel, resumen y mails" },
]

export function IndicadorPasos({
  paso,
  habilitado,
  pendientes,
  onCambiar,
}: {
  paso: Paso
  habilitado: boolean
  pendientes: number
  onCambiar: (p: Paso) => void
}) {
  return (
    <nav aria-label="Progreso de la conciliación">
      <ol className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {PASOS.map((p) => {
          const activo = p.n === paso
          const hecho = p.n < paso
          const disponible = p.n === 1 || habilitado
          return (
            <li key={p.n}>
              <button
                type="button"
                disabled={!disponible}
                onClick={() => onCambiar(p.n)}
                aria-current={activo ? "step" : undefined}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                  activo ? "border-primary bg-accent" : "border-border bg-card hover:bg-muted",
                )}
              >
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums",
                    activo || hecho
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-muted-foreground",
                  )}
                >
                  {hecho ? <Check className="size-3.5" aria-hidden="true" /> : p.n}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{p.titulo}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {p.n === 3 && habilitado && pendientes > 0 ? `${pendientes} pendientes` : p.detalle}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
