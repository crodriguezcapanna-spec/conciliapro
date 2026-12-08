"use client"

import { useState } from "react"
import { Copy, Download, FileSpreadsheet, Info, Mail, Sparkles } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { sumaExacta } from "@/lib/conciliacion"
import { descargarProvisiones, descargarResultados } from "@/lib/exportar"
import { aaaamm, moneda } from "@/lib/formato"
import { armarDatosRedaccion, redaccionPorPlantilla, type Redaccion } from "@/lib/redaccion"
import type { DecisionProvision, DecisionRepetida, ResultadoConciliacion } from "@/lib/tipos"

function descargarTexto(nombre: string, contenido: string) {
  const blob = new Blob([contenido], { type: "text/plain;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = nombre
  a.click()
  URL.revokeObjectURL(url)
}

async function copiar(texto: string) {
  try {
    await navigator.clipboard.writeText(texto)
    toast.success("Copiado al portapapeles")
  } catch {
    toast.error("No se pudo copiar. Seleccioná el texto y copialo a mano.")
  }
}

function Acciones({ texto, archivo }: { texto: string; archivo: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" onClick={() => copiar(texto)}>
        <Copy data-icon="inline-start" aria-hidden="true" />
        Copiar
      </Button>
      <Button size="sm" variant="outline" onClick={() => descargarTexto(archivo, texto)}>
        <Download data-icon="inline-start" aria-hidden="true" />
        Descargar .txt
      </Button>
    </div>
  )
}

// Abre Gmail con el mail precargado y sin destinatario. Gmail lo guarda solo
// en Borradores; nunca se envía desde la app.
// Gmail rechaza links de más de ~8.000 caracteres (error 400).
const LARGO_MAXIMO_URL = 7500

// Los espacios van como "+" para que el link sea más corto (las tablas tienen muchos).
const codificar = (texto: string) => encodeURIComponent(texto).replace(/%20/g, "+")

function urlGmail(asunto: string, cuerpo?: string) {
  let url = `https://mail.google.com/mail/?view=cm&fs=1&su=${codificar(asunto)}`
  if (cuerpo) url += `&body=${codificar(cuerpo)}`
  return url
}

async function abrirEnGmail(mail: { asunto: string; cuerpo: string }) {
  const completa = urlGmail(mail.asunto, mail.cuerpo)
  if (completa.length <= LARGO_MAXIMO_URL) {
    window.open(completa, "_blank", "noopener")
    toast.success("Se abrió en Gmail: queda guardado en Borradores, sin enviar.")
    return
  }
  // Mail demasiado largo para pasarlo en el link: se copia el cuerpo para pegarlo.
  const copia = navigator.clipboard.writeText(mail.cuerpo)
  const ventana = window.open(urlGmail(mail.asunto), "_blank")
  if (ventana) ventana.opener = null
  try {
    await copia
    toast.info("El mail es largo: copiamos el cuerpo, pegalo en Gmail (Cmd/Ctrl + V).")
  } catch {
    toast.error("No se pudo copiar el cuerpo. Copialo con el botón Copiar y pegalo en Gmail.")
  }
  if (!ventana) toast.error("El navegador bloqueó la ventana nueva. Permití ventanas emergentes para este sitio.")
}

function BorradorMail({
  id,
  titulo,
  destinatario,
  mail,
  archivo,
  onCambiar,
}: {
  id: string
  titulo: string
  destinatario: string
  mail: { asunto: string; cuerpo: string }
  archivo: string
  onCambiar: (m: { asunto: string; cuerpo: string }) => void
}) {
  const texto = `Asunto: ${mail.asunto}\n\n${mail.cuerpo}`
  return (
    <Card>
      <CardHeader>
        <CardTitle>{titulo}</CardTitle>
        <CardDescription>Para: {destinatario} · Borrador, no se envía.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-asunto`}>Asunto</Label>
          <Input id={`${id}-asunto`} value={mail.asunto} onChange={(e) => onCambiar({ ...mail, asunto: e.target.value })} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-cuerpo`}>Cuerpo</Label>
          <Textarea
            id={`${id}-cuerpo`}
            value={mail.cuerpo}
            onChange={(e) => onCambiar({ ...mail, cuerpo: e.target.value })}
            className="min-h-80 font-mono text-xs leading-relaxed"
          />
        </div>
      </CardContent>
      <CardFooter className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => abrirEnGmail(mail)}>
          <Mail data-icon="inline-start" aria-hidden="true" />
          Abrir en Gmail
        </Button>
        <Acciones texto={texto} archivo={archivo} />
      </CardFooter>
    </Card>
  )
}

export function PasoSalidas({
  resultado,
  decisionesProvision,
  decisionesRepetidas,
}: {
  resultado: ResultadoConciliacion
  decisionesProvision: Record<string, DecisionProvision>
  decisionesRepetidas: Record<string, DecisionRepetida>
}) {
  const [redaccion, setRedaccion] = useState<Redaccion | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [generando, setGenerando] = useState(false)

  const periodo = aaaamm(resultado.fechaCorte)
  const aprobadas = resultado.provisiones.filter((p) => decisionesProvision[p.clave] === "aprobada")
  const totalAprobado = sumaExacta(aprobadas.map((p) => p.importeSeguimiento))
  const repetidasPendientes = resultado.repetidas.filter((r) => !decisionesRepetidas[r.oc]).length

  const generar = async () => {
    setGenerando(true)
    const datos = armarDatosRedaccion(resultado, decisionesProvision, totalAprobado)
    try {
      const res = await fetch("/api/redactar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const json = (await res.json()) as Redaccion & { fuente: "ia" | "plantilla"; aviso?: string }
      setRedaccion({ resumen: json.resumen, mailAdministracion: json.mailAdministracion, mailOwner: json.mailOwner })
      setAviso(json.fuente === "plantilla" ? (json.aviso ?? "Se usó una plantilla fija.") : null)
    } catch {
      setRedaccion(redaccionPorPlantilla(datos))
      setAviso("No pudimos contactar al servicio de redacción: se muestra una versión armada con plantillas fijas.")
    } finally {
      setGenerando(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-mono text-base">provisiones_{periodo}.xlsx</CardTitle>
            <CardDescription className="leading-relaxed">
              Formato de Finanzas, solo con las provisiones aprobadas: {aprobadas.length} de {resultado.provisiones.length}{" "}
              por {moneda(totalAprobado)}.
            </CardDescription>
          </CardHeader>
          <CardFooter className="mt-auto">
            <Button
              disabled={aprobadas.length === 0}
              onClick={() => descargarProvisiones(resultado, decisionesProvision)}
            >
              <FileSpreadsheet data-icon="inline-start" aria-hidden="true" />
              Descargar provisiones
            </Button>
          </CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="font-mono text-base">resultados_conciliacion_{periodo}.xlsx</CardTitle>
            <CardDescription className="leading-relaxed">
              Hojas Resumen, Conciliacion, No_encontrados, Diferencias, Imputacion_OWNER, Detalle_Finanzas y
              Revisiones_Manuales.
            </CardDescription>
          </CardHeader>
          <CardFooter className="mt-auto">
            <Button
              variant="outline"
              onClick={() => descargarResultados(resultado, decisionesProvision, decisionesRepetidas)}
            >
              <FileSpreadsheet data-icon="inline-start" aria-hidden="true" />
              Descargar resultados
            </Button>
          </CardFooter>
        </Card>
      </div>

      {(repetidasPendientes > 0 || aprobadas.length === 0) && (
        <Alert>
          <Info aria-hidden="true" />
          <AlertTitle>Decisiones pendientes</AlertTitle>
          <AlertDescription>
            {repetidasPendientes > 0 && `${repetidasPendientes} OC repetidas siguen sin decisión. `}
            {aprobadas.length === 0 && "Todavía no aprobaste ninguna provisión, por eso el archivo de provisiones está deshabilitado."}
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Resumen ejecutivo y borradores de mail</CardTitle>
          <CardDescription className="leading-relaxed">
            La IA solo redacta a partir de los resultados ya calculados (OC, estados, importes y explicaciones): no
            recibe los archivos. Revisá y editá el texto antes de usarlo.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button onClick={generar} disabled={generando}>
            <Sparkles data-icon="inline-start" aria-hidden="true" />
            {generando ? "Redactando…" : redaccion ? "Volver a generar" : "Generar resumen y mails"}
          </Button>
        </CardFooter>
      </Card>

      {aviso && (
        <Alert>
          <Info aria-hidden="true" />
          <AlertTitle>Versión con plantilla</AlertTitle>
          <AlertDescription>{aviso}</AlertDescription>
        </Alert>
      )}

      {redaccion && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Resumen ejecutivo</CardTitle>
              <CardDescription>Máximo 5 líneas.</CardDescription>
            </CardHeader>
            <CardContent>
              <Label htmlFor="resumen" className="sr-only">
                Resumen ejecutivo
              </Label>
              <Textarea
                id="resumen"
                value={redaccion.resumen}
                onChange={(e) => setRedaccion({ ...redaccion, resumen: e.target.value })}
                className="min-h-36 leading-relaxed"
              />
            </CardContent>
            <CardFooter>
              <Acciones texto={redaccion.resumen} archivo={`resumen_ejecutivo_${periodo}.txt`} />
            </CardFooter>
          </Card>
          <div className="grid gap-6 xl:grid-cols-2">
            <BorradorMail
              id="mail-admin"
              titulo="Pedido de corrección"
              destinatario="Administración (carga de OC)"
              mail={redaccion.mailAdministracion}
              archivo={`mail_correccion_administracion_${periodo}.txt`}
              onCambiar={(m) => setRedaccion({ ...redaccion, mailAdministracion: m })}
            />
            <BorradorMail
              id="mail-owner"
              titulo="Alertas de provisión"
              destinatario="Owner · Brand Marketing"
              mail={redaccion.mailOwner}
              archivo={`mail_alertas_provision_${periodo}.txt`}
              onCambiar={(m) => setRedaccion({ ...redaccion, mailOwner: m })}
            />
          </div>
        </>
      )}
    </div>
  )
}
