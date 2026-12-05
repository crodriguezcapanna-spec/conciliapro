import { anthropic } from "@ai-sdk/anthropic"
import { generateText, Output } from "ai"
import { z } from "zod"
import { redaccionPorPlantilla, type DatosRedaccion } from "@/lib/redaccion"

export const maxDuration = 60

const SISTEMA =
  "Sos analista de control presupuestario. Redactá en castellano rioplatense, tono cordial y concreto. No inventes datos ni importes: usá exclusivamente los que recibís."

const esquema = z.object({
  resumen: z.string().describe("Resumen ejecutivo de 5 líneas como máximo, separadas por saltos de línea"),
  mailAdministracion: z.object({ asunto: z.string(), cuerpo: z.string() }),
  mailOwner: z.object({ asunto: z.string(), cuerpo: z.string() }),
})

const INSTRUCCIONES = `Con los resultados de conciliación en JSON que siguen, redactá:
1. "resumen": resumen ejecutivo de máximo 5 líneas para un lector de Finanzas.
2. "mailAdministracion": mail de pedido de corrección para Administración (quienes cargan las OC). Agrupá los casos por tipo (campo "correcciones") y mostrá cada grupo en una tabla de texto plano con columnas OC, importes, diferencia, proveedores y qué necesitamos que corrijan o aclaren.
3. "mailOwner": mail de alertas de provisión para el owner (Brand Marketing) con las entregas vencidas (campo "provisiones") en una tabla, indicando la decisión tomada en cada una, y pidiendo que confirme si el gasto se devengó.
Copiá los importes, OC y proveedores tal cual vienen. Los mails son borradores: no digas que ya se enviaron.`

export async function POST(req: Request) {
  const datos = (await req.json()) as DatosRedaccion
  if (!datos?.kpis || !Array.isArray(datos.correcciones) || !Array.isArray(datos.provisiones)) {
    return Response.json({ error: "Datos inválidos" }, { status: 400 })
  }

  const plantilla = redaccionPorPlantilla(datos)
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({
      ...plantilla,
      fuente: "plantilla",
      aviso: "No hay una API key de Anthropic configurada (ANTHROPIC_API_KEY): se muestra una versión armada con plantillas fijas.",
    })
  }

  try {
    const { output } = await generateText({
      model: anthropic("claude-sonnet-5-5"),
      system: SISTEMA,
      prompt: `${INSTRUCCIONES}\n\n${JSON.stringify(datos)}`,
      output: Output.object({ schema: esquema }),
    })
    return Response.json({ ...output, fuente: "ia" })
  } catch (error) {
    console.error("[redactar] Error al generar con IA:", error)
    return Response.json({
      ...plantilla,
      fuente: "plantilla",
      aviso: "No se pudo generar el texto con IA: se muestra una versión armada con plantillas fijas.",
    })
  }
}
