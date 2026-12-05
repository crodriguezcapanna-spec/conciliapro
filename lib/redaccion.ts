import { fecha, moneda, numero } from "./formato"
import type { DecisionProvision, ResultadoConciliacion, ResultadoOC } from "./tipos"

export interface ItemCorreccion {
  oc: string
  detalle: string
  importeSeguimiento: string
  importeFinanzas: string
  diferencia: string
  proveedorSeguimiento: string
  proveedorFinanzas: string
  pedido: string
}

export interface GrupoCorreccion {
  tipo: string
  items: ItemCorreccion[]
}

export interface ItemProvision {
  oc: string
  proveedor: string
  importe: string
  fechaEntrega: string
  concepto: string
  iniciativa: string
  diasVencida: number
  decision: string
}

export interface DatosRedaccion {
  periodo: string
  fechaCorte: string
  kpis: {
    ocProcesadas: number
    conciliadas: number
    porcentajeConciliado: string
    hallazgos: number
    provisionesPropuestas: string
    cantidadProvisiones: number
    provisionesAprobadas: string
    horasAhorradas: string
  }
  owner: {
    tradeExcluido: string
    institucional: string
    brandSinOc: string
    tradeEnSeguimiento: string
  }
  correcciones: GrupoCorreccion[]
  provisiones: ItemProvision[]
}

export interface Redaccion {
  resumen: string
  mailAdministracion: { asunto: string; cuerpo: string }
  mailOwner: { asunto: string; cuerpo: string }
}

export const ETIQUETA_DECISION: Record<DecisionProvision, string> = {
  pendiente: "Pendiente de decisión",
  aprobada: "Aprobada",
  rechazada: "Rechazada",
  info: "Se pide información",
}

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
]

export function nombrePeriodo(d: Date): string {
  return `${MESES[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

function item(r: ResultadoOC, pedido: string): ItemCorreccion {
  return {
    oc: r.oc ?? r.clave,
    detalle: r.explicacion,
    importeSeguimiento: moneda(r.importeSeguimiento),
    importeFinanzas: moneda(r.importeFinanzas),
    diferencia: moneda(r.diferencia),
    proveedorSeguimiento: r.proveedorSeguimiento ?? "—",
    proveedorFinanzas: r.proveedoresFinanzas.join(", ") || "—",
    pedido,
  }
}

const fmtBucket = (b: { lineas: number; monto: number }) => `${b.lineas} líneas · ${moneda(b.monto)}`

export function armarDatosRedaccion(
  r: ResultadoConciliacion,
  decisiones: Record<string, DecisionProvision>,
  montoAprobado: number,
): DatosRedaccion {
  const con = (e: ResultadoOC["estados"][number]) => r.resultados.filter((x) => x.estados.includes(e))
  const grupos: GrupoCorreccion[] = [
    {
      tipo: "Diferencias de importe",
      items: con("DIFERENCIA_DE_IMPORTE").map((x) => item(x, "Revisar el importe cargado y corregir la OC o el registro contable.")),
    },
    {
      tipo: "Diferencias de proveedor",
      items: con("DIFERENCIA_DE_PROVEEDOR").map((x) => item(x, "Confirmar el proveedor correcto y corregirlo donde corresponda.")),
    },
    {
      tipo: "Mal imputadas (owner distinto de Brand Marketing)",
      items: con("INCONSISTENCIA_DE_IMPUTACION").map((x) =>
        item(x, `Reimputar a BRAND MARKETING (hoy figura ${x.ownersFinanzas.filter(Boolean).join(", ")}).`),
      ),
    },
    {
      tipo: "Owner vacío en Finanzas",
      items: con("OWNER_NO_INFORMADO").map((x) => item(x, "Completar el owner en SAP (esperado: BRAND MARKETING).")),
    },
    {
      tipo: "No impactadas en Finanzas (con MIGO o factura)",
      items: r.resultados
        .filter((x) => x.tratamiento === "Revisar impacto con Administración")
        .map((x) => item(x, "Revisar por qué el gasto no impacta en SAP pese a tener recepción o factura.")),
    },
    {
      tipo: "Solo en SAP (no están en el seguimiento)",
      items: r.soloEnSap.map((s) => ({
        oc: s.oc,
        detalle: `Imputada a BRAND MARKETING en Finanzas (${s.lineas.length} línea${s.lineas.length === 1 ? "" : "s"}) pero no figura en el seguimiento del área.`,
        importeSeguimiento: "—",
        importeFinanzas: moneda(s.monto),
        diferencia: "—",
        proveedorSeguimiento: "—",
        proveedorFinanzas: s.proveedores.join(", ") || "—",
        pedido: "Confirmar si el gasto corresponde a Brand Marketing o si debe reimputarse.",
      })),
    },
    {
      tipo: "OC con múltiples proveedores",
      items: con("OC_CON_MULTIPLES_PROVEEDORES").map((x) => item(x, "Aclarar qué proveedor corresponde a la OC.")),
    },
  ].filter((g) => g.items.length > 0)

  return {
    periodo: nombrePeriodo(r.fechaCorte),
    fechaCorte: fecha(r.fechaCorte),
    kpis: {
      ocProcesadas: r.ocProcesadas,
      conciliadas: r.conciliadas,
      porcentajeConciliado: `${numero(r.porcentajeConciliado, 1)} %`,
      hallazgos: r.hallazgos,
      provisionesPropuestas: moneda(r.montoProvisiones),
      cantidadProvisiones: r.provisiones.length,
      provisionesAprobadas: moneda(montoAprobado),
      horasAhorradas: `${numero(r.minutosAhorrados / 60, 1)} h`,
    },
    owner: {
      tradeExcluido: fmtBucket(r.resumenOwner.tradeExcluido),
      institucional: fmtBucket(r.resumenOwner.institucional),
      brandSinOc: fmtBucket(r.resumenOwner.brandSinOc),
      tradeEnSeguimiento: fmtBucket(r.resumenOwner.tradeEnSeguimiento),
    },
    correcciones: grupos,
    provisiones: r.provisiones.map((p) => {
      const f = p.filasSeguimiento[0]
      return {
        oc: p.oc ?? p.clave,
        proveedor: p.proveedorSeguimiento ?? "—",
        importe: moneda(p.importeSeguimiento),
        fechaEntrega: fecha(f.fechaEntrega),
        concepto: f.concepto ?? "—",
        iniciativa: f.iniciativa ?? "—",
        diasVencida: p.diasVencida ?? 0,
        decision: ETIQUETA_DECISION[decisiones[p.clave] ?? "pendiente"],
      }
    }),
  }
}

function tabla(encabezados: string[], filas: string[][]): string {
  const anchos = encabezados.map((h, i) => Math.max(h.length, ...filas.map((f) => f[i].length)))
  const linea = (celdas: string[]) => `| ${celdas.map((c, i) => c.padEnd(anchos[i])).join(" | ")} |`
  return [linea(encabezados), `|${anchos.map((a) => "-".repeat(a + 2)).join("|")}|`, ...filas.map(linea)].join("\n")
}

export function redaccionPorPlantilla(d: DatosRedaccion): Redaccion {
  const totalCorrecciones = d.correcciones.reduce((n, g) => n + g.items.length, 0)
  const resumen = [
    `Cierre ${d.periodo} (corte ${d.fechaCorte}): ${d.kpis.ocProcesadas} OC procesadas, ${d.kpis.conciliadas} conciliadas (${d.kpis.porcentajeConciliado}).`,
    `Se detectaron ${d.kpis.hallazgos} hallazgos; ${totalCorrecciones} requieren corrección o aclaración de Administración.`,
    `Se proponen ${d.kpis.cantidadProvisiones} provisiones por ${d.kpis.provisionesPropuestas}; aprobadas hasta ahora: ${d.kpis.provisionesAprobadas}.`,
    `Trade excluido: ${d.owner.tradeExcluido}. Institucional sumado: ${d.owner.institucional}.`,
    `Tiempo estimado ahorrado: ${d.kpis.horasAhorradas} de revisión manual.`,
  ].join("\n")

  const bloques = d.correcciones.map((g) =>
    [
      `${g.tipo} (${g.items.length})`,
      tabla(
        ["OC", "Seguimiento", "Finanzas", "Diferencia", "Proveedor seg.", "Proveedor Fin.", "Qué necesitamos"],
        g.items.map((i) => [
          i.oc,
          i.importeSeguimiento,
          i.importeFinanzas,
          i.diferencia,
          i.proveedorSeguimiento,
          i.proveedorFinanzas,
          i.pedido,
        ]),
      ),
    ].join("\n"),
  )

  const mailAdministracion = {
    asunto: `Conciliación ${d.periodo}: pedido de corrección de ${totalCorrecciones} OC`,
    cuerpo: [
      "Hola, equipo de Administración:",
      "",
      `Les escribo por la conciliación del cierre de ${d.periodo} (corte ${d.fechaCorte}) entre el reporte de Finanzas y el seguimiento de Brand Marketing. Encontramos los siguientes casos que necesitan corrección o aclaración:`,
      "",
      bloques.length ? bloques.join("\n\n") : "No hay casos para corregir en este cierre.",
      "",
      "¿Nos confirman cuando estén revisados? Cualquier duda, quedo a disposición.",
      "",
      "Saludos,",
      "Control presupuestario – Brand Marketing",
    ].join("\n"),
  }

  const mailOwner = {
    asunto: `Cierre ${d.periodo}: ${d.provisiones.length} entregas vencidas a confirmar para provisión`,
    cuerpo: [
      "Hola:",
      "",
      `En la conciliación del cierre de ${d.periodo} (corte ${d.fechaCorte}) encontramos entregas vencidas que no tienen recepción, factura ni impacto en Finanzas. Para cada una necesitamos que nos confirmes si el gasto se devengó, así definimos si se provisiona:`,
      "",
      d.provisiones.length
        ? tabla(
            ["OC", "Proveedor", "Concepto", "Entrega esperada", "Vencida hace", "Importe", "Decisión"],
            d.provisiones.map((p) => [
              p.oc,
              p.proveedor,
              `${p.concepto} (${p.iniciativa})`,
              p.fechaEntrega,
              `${p.diasVencida} días`,
              p.importe,
              p.decision,
            ]),
          )
        : "No hay entregas vencidas pendientes en este cierre.",
      "",
      `Total propuesto: ${d.kpis.provisionesPropuestas}. Aprobado hasta ahora: ${d.kpis.provisionesAprobadas}.`,
      "",
      "Gracias,",
      "Control presupuestario – Brand Marketing",
    ].join("\n"),
  }

  return { resumen, mailAdministracion, mailOwner }
}
