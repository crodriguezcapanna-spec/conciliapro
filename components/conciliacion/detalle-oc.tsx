"use client"

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { fecha, moneda } from "@/lib/formato"
import type { ResultadoOC } from "@/lib/tipos"
import { EstadoBadge } from "./estado-badge"

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string | number | null }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="text-sm font-medium tabular-nums">{valor ?? "—"}</dd>
    </div>
  )
}

export function DetalleOC({ resultado, onCerrar }: { resultado: ResultadoOC | null; onCerrar: () => void }) {
  const r = resultado
  return (
    <Sheet open={r !== null} onOpenChange={(abierto) => !abierto && onCerrar()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-2xl">
        {r && (
          <>
            <SheetHeader className="border-b border-border">
              <SheetTitle className="font-mono text-lg">{r.oc ?? r.clave}</SheetTitle>
              <SheetDescription className="leading-relaxed">{r.explicacion}</SheetDescription>
              <div className="flex flex-wrap gap-1 pt-2">
                {r.estados.map((e) => (
                  <EstadoBadge key={e} estado={e} />
                ))}
              </div>
            </SheetHeader>

            <div className="flex flex-col gap-6 px-4 pb-6">
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <Dato etiqueta="Importe seguimiento" valor={moneda(r.importeSeguimiento)} />
                <Dato etiqueta="Importe Finanzas" valor={moneda(r.importeFinanzas)} />
                <Dato etiqueta="Diferencia" valor={moneda(r.diferencia)} />
                <Dato etiqueta="Proveedor seguimiento" valor={r.proveedorSeguimiento} />
                <Dato etiqueta="Proveedor Finanzas" valor={r.proveedoresFinanzas.join(", ") || null} />
                <Dato etiqueta="Tratamiento" valor={r.tratamiento} />
              </dl>
              {r.avisos.length > 0 && (
                <ul className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-sm">
                  {r.avisos.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              )}

              <section className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold">Líneas de Finanzas ({r.lineasFinanzas.length})</h3>
                {r.lineasFinanzas.length === 0 ? (
                  <p className="text-sm text-muted-foreground">La OC no figura en el reporte de Finanzas.</p>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Fila</TableHead>
                          <TableHead>Documento</TableHead>
                          <TableHead>Tipo</TableHead>
                          <TableHead>MIGO</TableHead>
                          <TableHead>Fecha</TableHead>
                          <TableHead>Owner</TableHead>
                          <TableHead className="text-right">Monto</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {r.lineasFinanzas.map((l) => (
                          <TableRow key={l.fila}>
                            <TableCell className="tabular-nums text-muted-foreground">{l.fila}</TableCell>
                            <TableCell className="font-mono text-xs">{l.documentoFinanciero ?? "—"}</TableCell>
                            <TableCell className="font-mono text-xs">{l.tipoDocumento ?? "—"}</TableCell>
                            <TableCell className="font-mono text-xs">{l.migo ?? "Sin MIGO"}</TableCell>
                            <TableCell className="tabular-nums">{fecha(l.fechaContabilizacion)}</TableCell>
                            <TableCell className="text-xs">{l.owner ?? "Vacío"}</TableCell>
                            <TableCell className="text-right tabular-nums">{moneda(l.monto)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </section>

              <section className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold">Filas del seguimiento ({r.filasSeguimiento.length})</h3>
                <div className="overflow-x-auto rounded-lg border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Fila</TableHead>
                        <TableHead>Proveedor</TableHead>
                        <TableHead>Entrega esperada</TableHead>
                        <TableHead>MIGO</TableHead>
                        <TableHead>Factura</TableHead>
                        <TableHead>Concepto</TableHead>
                        <TableHead className="text-right">Monto</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {r.filasSeguimiento.map((f) => (
                        <TableRow key={f.fila}>
                          <TableCell className="tabular-nums text-muted-foreground">{f.fila}</TableCell>
                          <TableCell className="font-mono text-xs">{f.proveedor ?? "—"}</TableCell>
                          <TableCell className="tabular-nums">{fecha(f.fechaEntrega)}</TableCell>
                          <TableCell className="font-mono text-xs">{f.migo ?? "—"}</TableCell>
                          <TableCell className="font-mono text-xs">{f.factura ?? "—"}</TableCell>
                          <TableCell className="text-xs">
                            {f.concepto ?? "—"} · {f.iniciativa ?? "—"}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{moneda(f.monto)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </section>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
