"use client"

import { useState } from "react"
import { ArrowRight, Check, HelpCircle, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { sumaExacta, textoProvision } from "@/lib/conciliacion"
import { fecha, moneda } from "@/lib/formato"
import { ETIQUETA_DECISION } from "@/lib/redaccion"
import { cn } from "@/lib/utils"
import type {
  DecisionProvision,
  DecisionRepetida,
  ResultadoConciliacion,
  SugerenciaRepetida,
} from "@/lib/tipos"
import { EstadoBadge } from "./estado-badge"

const OPCIONES: { valor: DecisionRepetida; etiqueta: string; detalle: string }[] = [
  { valor: "sumar", etiqueta: "Sumar", detalle: "Son compromisos distintos: se suman las filas." },
  { valor: "duplicado", etiqueta: "Contar una vez (duplicado)", detalle: "Es una carga duplicada: se toma una sola fila." },
  { valor: "revisar", etiqueta: "Revisar con Administración", detalle: "Queda en revisión manual y se informa." },
]

function TarjetaRepetida({
  sugerencia,
  resultado,
  aplicada,
  onAplicar,
}: {
  sugerencia: SugerenciaRepetida
  resultado: ResultadoConciliacion
  aplicada?: DecisionRepetida
  onAplicar: (d: DecisionRepetida) => void
}) {
  const [eleccion, setEleccion] = useState<DecisionRepetida>(aplicada ?? sugerencia.recomendada)
  const oc = resultado.resultados.find((r) => r.oc === sugerencia.oc)
  const filas = oc?.filasSeguimiento ?? []

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-mono">{sugerencia.oc}</CardTitle>
        <CardDescription className="leading-relaxed">{sugerencia.lectura}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fila</TableHead>
                <TableHead>Proveedor</TableHead>
                <TableHead>Concepto</TableHead>
                <TableHead>Entrega</TableHead>
                <TableHead className="text-right">Monto</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filas.map((f) => (
                <TableRow key={f.fila}>
                  <TableCell className="tabular-nums text-muted-foreground">{f.fila}</TableCell>
                  <TableCell className="font-mono text-xs">{f.proveedor ?? "—"}</TableCell>
                  <TableCell className="text-xs">
                    {f.concepto ?? "—"} · {f.iniciativa ?? "—"}
                  </TableCell>
                  <TableCell className="tabular-nums">{fecha(f.fechaEntrega)}</TableCell>
                  <TableCell className="text-right tabular-nums">{moneda(f.monto)}</TableCell>
                </TableRow>
              ))}
              <TableRow className="bg-muted/50">
                <TableCell colSpan={4} className="text-xs font-medium">
                  Suma del seguimiento · Importe de Finanzas
                </TableCell>
                <TableCell className="text-right text-xs tabular-nums">
                  {moneda(sumaExacta(filas.map((f) => f.monto)))} · {moneda(sugerencia.importeFinanzas)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">¿Cómo la tratamos?</legend>
          <div className="grid gap-2 md:grid-cols-3">
            {OPCIONES.map((o) => (
              <label
                key={o.valor}
                className={cn(
                  "flex cursor-pointer flex-col gap-1 rounded-lg border px-3 py-2.5 text-sm transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                  eleccion === o.valor ? "border-primary bg-accent" : "border-border hover:bg-muted",
                )}
              >
                <span className="flex items-center gap-2 font-medium">
                  <input
                    type="radio"
                    name={`decision-${sugerencia.oc}`}
                    value={o.valor}
                    checked={eleccion === o.valor}
                    onChange={() => setEleccion(o.valor)}
                    className="accent-primary"
                  />
                  {o.etiqueta}
                  {o.valor === sugerencia.recomendada && (
                    <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground">
                      Recomendada
                    </span>
                  )}
                </span>
                <span className="text-xs leading-relaxed text-muted-foreground">{o.detalle}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </CardContent>
      <CardFooter className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-sm" aria-live="polite">
          <span className="text-muted-foreground">{aplicada ? "Estado actual:" : "Sin decidir:"}</span>
          {oc?.estados.map((e) => <EstadoBadge key={e} estado={e} />)}
        </div>
        <Button onClick={() => onAplicar(eleccion)} variant={aplicada === eleccion ? "outline" : "default"}>
          {aplicada === eleccion ? "Decisión aplicada" : aplicada ? "Cambiar decisión" : "Aplicar decisión"}
        </Button>
      </CardFooter>
    </Card>
  )
}

const BOTONES: { valor: DecisionProvision; etiqueta: string; icono: typeof Check }[] = [
  { valor: "aprobada", etiqueta: "Aprobar", icono: Check },
  { valor: "rechazada", etiqueta: "Rechazar", icono: X },
  { valor: "info", etiqueta: "Pedir información", icono: HelpCircle },
]

export function PasoDecisiones({
  resultado,
  decisionesRepetidas,
  decisionesProvision,
  onDecidirRepetida,
  onDecidirProvision,
  onSiguiente,
}: {
  resultado: ResultadoConciliacion
  decisionesRepetidas: Record<string, DecisionRepetida>
  decisionesProvision: Record<string, DecisionProvision>
  onDecidirRepetida: (oc: string, d: DecisionRepetida) => void
  onDecidirProvision: (clave: string, d: DecisionProvision) => void
  onSiguiente: () => void
}) {
  const aprobadas = resultado.provisiones.filter((p) => decisionesProvision[p.clave] === "aprobada")
  const totalAprobado = sumaExacta(aprobadas.map((p) => p.importeSeguimiento))

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-4" aria-labelledby="titulo-repetidas">
        <div className="flex flex-col gap-1">
          <h2 id="titulo-repetidas" className="text-lg font-semibold">
            OC repetidas en el seguimiento
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            No se suman automáticamente. Revisá la lectura y elegí cómo tratarlas: el estado se recalcula al aplicar.
            Conciliado: {resultado.conciliadas} OC ({resultado.porcentajeConciliado.toFixed(1).replace(".", ",")} %).
          </p>
        </div>
        {resultado.repetidas.length === 0 ? (
          <p className="text-sm text-muted-foreground">No hay OC repetidas en este cierre.</p>
        ) : (
          resultado.repetidas.map((s) => (
            <TarjetaRepetida
              key={s.oc}
              sugerencia={s}
              resultado={resultado}
              aplicada={decisionesRepetidas[s.oc]}
              onAplicar={(d) => onDecidirRepetida(s.oc, d)}
            />
          ))
        )}
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="titulo-provisiones">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-1">
            <h2 id="titulo-provisiones" className="text-lg font-semibold">
              Provisiones propuestas
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Entregas vencidas sin recepción, factura ni impacto en Finanzas. Solo las aprobadas van al archivo de
              provisiones.
            </p>
          </div>
          <div className="flex flex-col items-start rounded-lg border border-border bg-card px-4 py-2 md:items-end">
            <span className="text-xs text-muted-foreground">
              Total aprobado ({aprobadas.length} de {resultado.provisiones.length})
            </span>
            <span className="text-xl font-semibold tabular-nums" aria-live="polite">
              {moneda(totalAprobado)}
            </span>
          </div>
        </div>
        {resultado.provisiones.length === 0 ? (
          <p className="text-sm text-muted-foreground">No hay provisiones propuestas en este cierre.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {resultado.provisiones.map((p) => {
              const decision = decisionesProvision[p.clave] ?? "pendiente"
              return (
                <Card key={p.clave} className={cn(decision === "rechazada" && "opacity-70")}>
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-col gap-0.5">
                        <CardTitle className="font-mono">{p.oc}</CardTitle>
                        <CardDescription className="font-mono text-xs">{p.proveedorSeguimiento}</CardDescription>
                      </div>
                      <span className="text-xl font-semibold tabular-nums">{moneda(p.importeSeguimiento)}</span>
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    <p className="text-sm leading-relaxed text-pretty">{textoProvision(p)}</p>
                    <p className="text-xs text-muted-foreground">
                      Decisión: <span className="font-medium text-foreground">{ETIQUETA_DECISION[decision]}</span>
                    </p>
                  </CardContent>
                  <CardFooter className="flex flex-wrap gap-2">
                    {BOTONES.map((b) => {
                      const activo = decision === b.valor
                      const Icono = b.icono
                      return (
                        <Button
                          key={b.valor}
                          size="sm"
                          variant={activo ? "default" : "outline"}
                          aria-pressed={activo}
                          onClick={() => onDecidirProvision(p.clave, activo ? "pendiente" : b.valor)}
                        >
                          <Icono data-icon="inline-start" aria-hidden="true" />
                          {b.etiqueta}
                        </Button>
                      )
                    })}
                  </CardFooter>
                </Card>
              )
            })}
          </div>
        )}
      </section>

      <div className="flex justify-end">
        <Button onClick={onSiguiente}>
          Ir a salidas
          <ArrowRight data-icon="inline-end" aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
