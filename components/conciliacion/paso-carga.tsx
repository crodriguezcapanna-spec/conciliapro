"use client"

import { useId, useRef, useState } from "react"
import { AlertCircle, CheckCircle2, FileSpreadsheet, Play, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ErrorArchivo, leerFinanzas, leerSeguimiento } from "@/lib/lectura"
import { numero } from "@/lib/formato"
import { cn } from "@/lib/utils"
import type { ArchivoFinanzas, ArchivoSeguimiento } from "@/lib/tipos"

interface Props {
  seguimiento: ArchivoSeguimiento | null
  finanzas: ArchivoFinanzas | null
  fechaCorte: string
  onSeguimiento: (a: ArchivoSeguimiento | null) => void
  onFinanzas: (a: ArchivoFinanzas | null) => void
  onFechaCorte: (v: string) => void
  onEjecutar: () => void
}

function ZonaArchivo({
  titulo,
  descripcion,
  cargado,
  onArchivo,
  error,
}: {
  titulo: string
  descripcion: string
  cargado: { nombre: string; filas: number } | null
  onArchivo: (f: File) => void
  error: string | null
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [arrastrando, setArrastrando] = useState(false)
  const id = useId()

  return (
    <div className="flex flex-col gap-2">
      <span id={`${id}-titulo`} className="text-sm font-medium">
        {titulo}
      </span>
      <button
        type="button"
        aria-labelledby={`${id}-titulo`}
        aria-describedby={`${id}-estado`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setArrastrando(true)
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => {
          e.preventDefault()
          setArrastrando(false)
          const f = e.dataTransfer.files?.[0]
          if (f) onArchivo(f)
        }}
        className={cn(
          "flex min-h-40 flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-6 text-center transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          arrastrando ? "border-primary bg-accent" : "border-input bg-muted/40 hover:bg-muted",
          error && "border-bad",
          cargado && !error && "border-solid border-ok/60 bg-card",
        )}
      >
        {cargado && !error ? (
          <>
            <FileSpreadsheet className="size-6 text-primary" aria-hidden="true" />
            <span className="max-w-full truncate text-sm font-medium">{cargado.nombre}</span>
            <span className="text-xs text-muted-foreground">Hacé clic para reemplazarlo</span>
          </>
        ) : (
          <>
            <Upload className="size-6 text-muted-foreground" aria-hidden="true" />
            <span className="text-sm font-medium">Arrastrá el Excel acá o hacé clic para elegirlo</span>
            <span className="text-xs text-muted-foreground">{descripcion}</span>
          </>
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.xlsm"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onArchivo(f)
          e.target.value = ""
        }}
      />
      <div id={`${id}-estado`} aria-live="polite" className="min-h-5 text-sm">
        {error ? (
          <p className="flex items-start gap-1.5 text-bad">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        ) : cargado ? (
          <p className="flex items-center gap-1.5 text-muted-foreground">
            <CheckCircle2 className="size-4 text-ok" aria-hidden="true" />
            Hoja Datos validada · {numero(cargado.filas)} registros
          </p>
        ) : null}
      </div>
    </div>
  )
}

export function PasoCarga(props: Props) {
  const { seguimiento, finanzas, fechaCorte, onSeguimiento, onFinanzas, onFechaCorte, onEjecutar } = props
  const [errorSeg, setErrorSeg] = useState<string | null>(null)
  const [errorFin, setErrorFin] = useState<string | null>(null)
  const [cargandoEjemplo, setCargandoEjemplo] = useState(false)

  const procesar = async (
    archivo: File | { nombre: string; buffer: ArrayBuffer },
    tipo: "seg" | "fin",
  ) => {
    const nombre = archivo instanceof File ? archivo.name : archivo.nombre
    const buffer = archivo instanceof File ? await archivo.arrayBuffer() : archivo.buffer
    const setError = tipo === "seg" ? setErrorSeg : setErrorFin
    try {
      if (tipo === "seg") onSeguimiento(leerSeguimiento(buffer, nombre))
      else onFinanzas(leerFinanzas(buffer, nombre))
      setError(null)
    } catch (e) {
      if (tipo === "seg") onSeguimiento(null)
      else onFinanzas(null)
      setError(e instanceof ErrorArchivo ? e.message : "No pudimos leer el archivo. Probá exportarlo de nuevo desde Excel.")
    }
  }

  const cargarEjemplo = async () => {
    setCargandoEjemplo(true)
    try {
      const [seg, fin] = await Promise.all(
        ["/ejemplos/01_Control_Interno_DRL.xlsx", "/ejemplos/02_Reporte_Finanzas_DRL.xlsx"].map((u) =>
          fetch(u).then((r) => r.arrayBuffer()),
        ),
      )
      await procesar({ nombre: "01_Control_Interno_DRL.xlsx", buffer: seg }, "seg")
      await procesar({ nombre: "02_Reporte_Finanzas_DRL.xlsx", buffer: fin }, "fin")
      onFechaCorte("2026-11-30")
    } finally {
      setCargandoEjemplo(false)
    }
  }

  const listo = seguimiento !== null && finanzas !== null && fechaCorte !== ""

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Cargar archivos del cierre</CardTitle>
        <CardDescription className="leading-relaxed">
          Los archivos se leen en tu navegador: no se suben a ningún servidor. Cada Excel tiene que tener la hoja{" "}
          <code className="font-mono text-xs">Datos</code> con los encabezados en la fila 3.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="grid gap-6 md:grid-cols-2">
          <ZonaArchivo
            titulo="Seguimiento interno"
            descripcion="01_Control_Interno_*.xlsx · lo impactado por Brand Marketing"
            cargado={seguimiento ? { nombre: seguimiento.nombre, filas: seguimiento.filas.length } : null}
            error={errorSeg}
            onArchivo={(f) => procesar(f, "seg")}
          />
          <ZonaArchivo
            titulo="Reporte de Finanzas"
            descripcion="02_Reporte_Finanzas_*.xlsx · exportado de SAP"
            cargado={finanzas ? { nombre: finanzas.nombre, filas: finanzas.lineas.length } : null}
            error={errorFin}
            onArchivo={(f) => procesar(f, "fin")}
          />
        </div>
        <div className="flex flex-col gap-4 border-t border-border pt-6 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-2">
            <Label htmlFor="fecha-corte">Fecha de corte</Label>
            <Input
              id="fecha-corte"
              type="date"
              value={fechaCorte}
              onChange={(e) => onFechaCorte(e.target.value)}
              className="w-48 tabular-nums"
            />
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="outline" onClick={cargarEjemplo} disabled={cargandoEjemplo}>
              <FileSpreadsheet data-icon="inline-start" aria-hidden="true" />
              {cargandoEjemplo ? "Cargando…" : "Usar archivos de ejemplo"}
            </Button>
            <Button onClick={onEjecutar} disabled={!listo}>
              <Play data-icon="inline-start" aria-hidden="true" />
              Ejecutar conciliación
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
