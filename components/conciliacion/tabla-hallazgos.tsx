"use client"

import { useMemo, useState } from "react"
import { Info, Search } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { TODOS_LOS_ESTADOS } from "@/lib/conciliacion"
import { moneda } from "@/lib/formato"
import { cn } from "@/lib/utils"
import type { Estado, ResultadoConciliacion, ResultadoOC, Tratamiento } from "@/lib/tipos"
import { ETIQUETA_ESTADO, EstadoBadge } from "./estado-badge"
import { DetalleOC } from "./detalle-oc"

export const claseSelect =
  "h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"

const TRATAMIENTOS: Tratamiento[] = [
  "Conciliado",
  "Propuesta de provisión",
  "Revisar impacto con Administración",
  "Pendiente, sin acción",
  "Corrección con Administración",
  "Revisión manual",
  "Decisión pendiente",
]

export function TablaHallazgos({ resultado }: { resultado: ResultadoConciliacion }) {
  const [estado, setEstado] = useState<Estado | "todos">("todos")
  const [tratamiento, setTratamiento] = useState<Tratamiento | "todos">("todos")
  const [busqueda, setBusqueda] = useState("")
  const [mostrarConciliadas, setMostrarConciliadas] = useState(false)
  const [seleccion, setSeleccion] = useState<ResultadoOC | null>(null)

  const filas = useMemo(() => {
    const q = busqueda.trim().toUpperCase()
    return resultado.resultados.filter((r) => {
      if (!mostrarConciliadas && r.estados.includes("CONCILIADO") && estado !== "CONCILIADO") return false
      if (estado !== "todos" && !r.estados.includes(estado)) return false
      if (tratamiento !== "todos" && r.tratamiento !== tratamiento) return false
      if (q) {
        const texto = [r.oc, r.clave, r.proveedorSeguimiento, ...r.proveedoresFinanzas].join(" ").toUpperCase()
        if (!texto.includes(q)) return false
      }
      return true
    })
  }, [resultado, estado, tratamiento, busqueda, mostrarConciliadas])

  return (
    <Card>
      <CardHeader>
        <CardTitle>Hallazgos</CardTitle>
        <CardDescription>
          Hacé clic en una OC para ver las líneas de Finanzas que la componen y las filas de origen.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="filtro-estado" className="text-xs text-muted-foreground">
              Estado
            </Label>
            <select
              id="filtro-estado"
              className={claseSelect}
              value={estado}
              onChange={(e) => setEstado(e.target.value as Estado | "todos")}
            >
              <option value="todos">Todos los estados</option>
              {TODOS_LOS_ESTADOS.map((e) => (
                <option key={e} value={e}>
                  {ETIQUETA_ESTADO[e]} ({resultado.conteoEstados[e]})
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="filtro-tratamiento" className="text-xs text-muted-foreground">
              Tratamiento
            </Label>
            <select
              id="filtro-tratamiento"
              className={claseSelect}
              value={tratamiento}
              onChange={(e) => setTratamiento(e.target.value as Tratamiento | "todos")}
            >
              <option value="todos">Todos los tratamientos</option>
              {TRATAMIENTOS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-1 flex-col gap-1.5 md:min-w-56">
            <Label htmlFor="filtro-busqueda" className="text-xs text-muted-foreground">
              Buscar
            </Label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="filtro-busqueda"
                placeholder="OC o proveedor"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="pl-8"
              />
            </div>
          </div>
          <div className="flex h-8 items-center gap-2">
            <Switch id="mostrar-conciliadas" checked={mostrarConciliadas} onCheckedChange={setMostrarConciliadas} />
            <Label htmlFor="mostrar-conciliadas">Mostrar conciliadas</Label>
          </div>
        </div>

        <p className="text-xs text-muted-foreground" aria-live="polite">
          {filas.length} de {resultado.resultados.length} OC
        </p>

        <div className="overflow-x-auto rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>OC</TableHead>
                <TableHead>Estados</TableHead>
                <TableHead>Proveedor seg. / Fin.</TableHead>
                <TableHead className="text-right">Importe seguimiento</TableHead>
                <TableHead className="text-right">Importe Finanzas</TableHead>
                <TableHead className="text-right">Diferencia</TableHead>
                <TableHead>Tratamiento</TableHead>
                <TableHead className="min-w-80">Explicación</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filas.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                    No hay OC que coincidan con los filtros.
                  </TableCell>
                </TableRow>
              )}
              {filas.map((r) => {
                const provFin = r.proveedoresFinanzas.join(", ") || "—"
                const provDistinto = r.estados.includes("DIFERENCIA_DE_PROVEEDOR")
                return (
                  <TableRow key={r.clave} className="align-top">
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => setSeleccion(r)}
                        className="font-mono text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
                      >
                        {r.oc ?? `Sin OC (fila ${r.filasSeguimiento[0]?.fila})`}
                      </button>
                    </TableCell>
                    <TableCell>
                      <div className="flex max-w-64 flex-wrap gap-1">
                        {r.estados.map((e) => (
                          <EstadoBadge key={e} estado={e} />
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-mono text-xs">
                      <span>{r.proveedorSeguimiento ?? "—"}</span>
                      <span className="text-muted-foreground"> / </span>
                      <span className={cn(provDistinto && "font-semibold text-alert")}>{provFin}</span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{moneda(r.importeSeguimiento)}</TableCell>
                    <TableCell className="text-right tabular-nums">{moneda(r.importeFinanzas)}</TableCell>
                    <TableCell
                      className={cn(
                        "text-right tabular-nums",
                        r.diferencia !== null && r.diferencia !== 0 && "font-semibold text-alert",
                      )}
                    >
                      {moneda(r.diferencia)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs">{r.tratamiento}</TableCell>
                    <TableCell className="whitespace-normal text-xs leading-relaxed text-muted-foreground">
                      {r.explicacion}
                      {r.avisos.map((a) => (
                        <span key={a} className="mt-1 flex items-center gap-1 text-foreground">
                          <Info className="size-3 shrink-0" aria-hidden="true" />
                          {a}
                        </span>
                      ))}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
      <DetalleOC resultado={seleccion} onCerrar={() => setSeleccion(null)} />
    </Card>
  )
}
