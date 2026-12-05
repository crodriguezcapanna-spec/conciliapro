"use client"

import { ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { TODOS_LOS_ESTADOS } from "@/lib/conciliacion"
import { moneda, numero } from "@/lib/formato"
import type { ArchivoFinanzas, ArchivoSeguimiento, Bucket, ResultadoConciliacion } from "@/lib/tipos"
import { ETIQUETA_ESTADO } from "./estado-badge"
import { TablaHallazgos } from "./tabla-hallazgos"

function Kpi({ titulo, valor, detalle }: { titulo: string; valor: string; detalle?: string }) {
  return (
    <Card size="sm" className="gap-1">
      <CardContent className="flex flex-col gap-1">
        <span className="text-xs font-medium text-muted-foreground">{titulo}</span>
        <span className="text-2xl font-semibold tabular-nums tracking-tight">{valor}</span>
        {detalle && <span className="text-xs text-muted-foreground">{detalle}</span>}
      </CardContent>
    </Card>
  )
}

function FilaDato({ etiqueta, valor, alerta }: { etiqueta: string; valor: number; alerta?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5 text-sm">
      <span className="text-muted-foreground">{etiqueta}</span>
      <span className={alerta && valor > 0 ? "font-semibold tabular-nums text-alert" : "font-medium tabular-nums"}>
        {numero(valor)}
      </span>
    </div>
  )
}

export function PasoResultados({
  resultado,
  seguimiento,
  finanzas,
  onSiguiente,
}: {
  resultado: ResultadoConciliacion
  seguimiento: ArchivoSeguimiento
  finanzas: ArchivoFinanzas
  onSiguiente: () => void
}) {
  const r = resultado
  const ro = r.resumenOwner
  const filasOwner: { etiqueta: string; b: Bucket; nota: string }[] = [
    { etiqueta: "Brand conciliable", b: ro.brandConciliable, nota: "Se concilia contra el seguimiento" },
    { etiqueta: "Trade excluido", b: ro.tradeExcluido, nota: "OC fuera del seguimiento: no se revisa" },
    { etiqueta: "Trade en OC del seguimiento", b: ro.tradeEnSeguimiento, nota: "Mal imputado en SAP" },
    { etiqueta: "Institucional sumado", b: ro.institucional, nota: "Producto sin cargo: se suma al total" },
    { etiqueta: "Brand sin OC", b: ro.brandSinOc, nota: "Ajustes y asientos manuales" },
  ]
  if (ro.ownerVacioEnSeguimiento.lineas > 0)
    filasOwner.push({ etiqueta: "Owner vacío en OC del seguimiento", b: ro.ownerVacioEnSeguimiento, nota: "Owner no informado" })
  if (ro.ownerVacioFuera.lineas + ro.otrosFuera.lineas > 0)
    filasOwner.push({
      etiqueta: "Owner vacío o desconocido (fuera del seguimiento)",
      b: { lineas: ro.ownerVacioFuera.lineas + ro.otrosFuera.lineas, monto: ro.ownerVacioFuera.monto + ro.otrosFuera.monto },
      nota: "Revisión manual",
    })

  const maximo = Math.max(1, ...Object.values(r.conteoEstados))
  const sc = seguimiento.calidad
  const fc = finanzas.calidad

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Indicadores principales" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi
          titulo="OC procesadas"
          valor={numero(r.ocProcesadas)}
          detalle={`${numero(sc.filas)} filas · ${numero(fc.filas)} líneas Fin.`}
        />
        <Kpi titulo="% conciliado" valor={`${numero(r.porcentajeConciliado, 1)} %`} detalle={`${r.conciliadas} OC conciliadas`} />
        <Kpi titulo="Hallazgos" valor={numero(r.hallazgos)} detalle={`Incluye ${r.soloEnSap.length} OC solo en SAP`} />
        <Kpi
          titulo="Provisiones propuestas"
          valor={moneda(r.montoProvisiones)}
          detalle={`${r.provisiones.length} OC con entrega vencida`}
        />
        <Kpi
          titulo="Tiempo ahorrado"
          valor={`${numero(r.minutosAhorrados / 60, 1)} h`}
          detalle={`${numero(r.minutosAhorrados)} min · 5 min por OC`}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Calidad de datos</CardTitle>
            <CardDescription>Los registros con problemas no se descartan: se marcan.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Seguimiento interno</h3>
              <div className="divide-y divide-border">
                <FilaDato etiqueta="Espacios limpiados" valor={sc.espaciosLimpiados} />
                <FilaDato etiqueta="Filas sin OC" valor={sc.sinOc} alerta />
                <FilaDato etiqueta="Filas sin monto" valor={sc.sinMonto} alerta />
                <FilaDato etiqueta="Filas sin proveedor" valor={sc.sinProveedor} alerta />
                <FilaDato etiqueta="Montos inválidos" valor={sc.montosInvalidos} alerta />
              </div>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Reporte de Finanzas</h3>
              <div className="divide-y divide-border">
                <FilaDato etiqueta="Espacios limpiados" valor={fc.espaciosLimpiados} />
                <FilaDato etiqueta="Líneas sin OC" valor={fc.sinOc} />
                <FilaDato etiqueta="Líneas sin proveedor" valor={fc.sinProveedor} />
                <FilaDato etiqueta="Montos inválidos" valor={fc.montosInvalidos} alerta />
                <FilaDato etiqueta="Owners vacíos" valor={fc.ownersVacios} alerta />
                <FilaDato etiqueta="Owners desconocidos" valor={fc.ownersDesconocidos} alerta />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Resumen por owner</CardTitle>
            <CardDescription>Primer filtro sobre las líneas del reporte de Finanzas.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Grupo</TableHead>
                  <TableHead className="text-right">Líneas</TableHead>
                  <TableHead className="text-right">Monto</TableHead>
                  <TableHead className="hidden md:table-cell">Tratamiento</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filasOwner.map((f) => (
                  <TableRow key={f.etiqueta}>
                    <TableCell className="font-medium">{f.etiqueta}</TableCell>
                    <TableCell className="text-right tabular-nums">{numero(f.b.lineas)}</TableCell>
                    <TableCell className="text-right tabular-nums">{moneda(f.b.monto)}</TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">{f.nota}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="mt-6 flex flex-col gap-2">
              <h3 className="text-sm font-medium">OC por estado</h3>
              <ul className="flex flex-col gap-1.5">
                {TODOS_LOS_ESTADOS.map((e) => (
                  <li key={e} className="grid grid-cols-[minmax(0,11rem)_1fr_2.5rem] items-center gap-3 text-sm">
                    <span className="truncate text-muted-foreground">{ETIQUETA_ESTADO[e]}</span>
                    <span className="h-3 rounded-sm bg-muted" aria-hidden="true">
                      <span
                        className="block h-full rounded-sm bg-primary"
                        style={{ width: `${(r.conteoEstados[e] / maximo) * 100}%` }}
                      />
                    </span>
                    <span className="text-right font-medium tabular-nums">{r.conteoEstados[e]}</span>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>

      <TablaHallazgos resultado={r} />

      <Card>
        <CardHeader>
          <CardTitle>OC solo en SAP</CardTitle>
          <CardDescription>
            Imputadas a Brand Marketing en Finanzas pero no registradas en el seguimiento del área.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {r.soloEnSap.length === 0 ? (
            <p className="text-sm text-muted-foreground">No hay OC de Brand solo en SAP.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>OC</TableHead>
                  <TableHead>Proveedor</TableHead>
                  <TableHead className="text-right">Líneas</TableHead>
                  <TableHead className="text-right">Monto</TableHead>
                  <TableHead className="hidden md:table-cell">Filas Finanzas</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {r.soloEnSap.map((s) => (
                  <TableRow key={s.oc}>
                    <TableCell className="font-mono text-xs font-medium">{s.oc}</TableCell>
                    <TableCell>{s.proveedores.join(", ") || "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{s.lineas.length}</TableCell>
                    <TableCell className="text-right tabular-nums">{moneda(s.monto)}</TableCell>
                    <TableCell className="hidden tabular-nums text-muted-foreground md:table-cell">
                      {s.lineas.map((l) => l.fila).join(", ")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={onSiguiente}>
          Ir a decisiones
          <ArrowRight data-icon="inline-end" aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
