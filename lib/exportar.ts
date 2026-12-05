import { utils, writeFile, type WorkBook } from "xlsx"
import { OWNER_BRAND } from "./conciliacion"
import { aaaamm, fecha } from "./formato"
import { ETIQUETA_DECISION } from "./redaccion"
import type { DecisionProvision, DecisionRepetida, ResultadoConciliacion, ResultadoOC } from "./tipos"

type Fila = Record<string, string | number | null>

function hoja(libro: WorkBook, nombre: string, filas: Fila[], columnas: string[]) {
  const ws = utils.json_to_sheet(filas, { header: columnas })
  ws["!cols"] = columnas.map((c) => ({ wch: Math.min(60, Math.max(12, c.length + 2)) }))
  utils.book_append_sheet(libro, ws, nombre)
}

const filasOrigen = (r: ResultadoOC) =>
  `Seg: ${r.filasSeguimiento.map((f) => f.fila).join(", ") || "—"} · Fin: ${r.lineasFinanzas.map((l) => l.fila).join(", ") || "—"}`

export function descargarProvisiones(r: ResultadoConciliacion, decisiones: Record<string, DecisionProvision>) {
  const columnas = [
    "Requerido por",
    "Cuenta",
    "Importe",
    "PEP",
    "Material",
    "Proveedor",
    "Concepto",
    "Orden de compra",
    "Observaciones (de existir)",
  ]
  const filas = r.provisiones
    .filter((p) => decisiones[p.clave] === "aprobada")
    .map((p) => {
      const f = p.filasSeguimiento[0]
      const esCuenta = (f.cuenta ?? "").toUpperCase().startsWith("CTA")
      const motivo = `Entrega esperada ${fecha(f.fechaEntrega)} sin recepción ni factura`
      return {
        "Requerido por": OWNER_BRAND,
        Cuenta: esCuenta ? f.cuenta : null,
        Importe: p.importeSeguimiento,
        PEP: esCuenta ? null : f.cuenta,
        Material: null,
        Proveedor: p.proveedorSeguimiento,
        Concepto: [f.concepto, f.iniciativa].filter(Boolean).join(" – "),
        "Orden de compra": p.oc,
        "Observaciones (de existir)": f.observaciones ? `${motivo}. ${f.observaciones}` : motivo,
      }
    })
  const libro = utils.book_new()
  hoja(libro, "Provisiones", filas, columnas)
  writeFile(libro, `provisiones_${aaaamm(r.fechaCorte)}.xlsx`)
}

export function descargarResultados(
  r: ResultadoConciliacion,
  decisionesProvision: Record<string, DecisionProvision>,
  decisionesRepetidas: Record<string, DecisionRepetida>,
) {
  const libro = utils.book_new()
  const ro = r.resumenOwner

  const resumen: Fila[] = [
    { Concepto: "Fecha de corte", Cantidad: null, Importe: null, Detalle: fecha(r.fechaCorte) },
    { Concepto: "OC procesadas", Cantidad: r.ocProcesadas, Importe: null, Detalle: null },
    { Concepto: "% conciliado", Cantidad: Math.round(r.porcentajeConciliado * 10) / 10, Importe: null, Detalle: null },
    { Concepto: "Hallazgos", Cantidad: r.hallazgos, Importe: null, Detalle: null },
    ...Object.entries(r.conteoEstados).map(([estado, n]) => ({
      Concepto: `Estado ${estado}`,
      Cantidad: n,
      Importe: r.resultados
        .filter((x) => x.estados.includes(estado as ResultadoOC["estados"][number]))
        .reduce((acc, x) => acc + Math.round((x.importeSeguimiento ?? 0) * 100), 0) / 100,
      Detalle: "Importe según seguimiento",
    })),
    { Concepto: "Brand conciliable", Cantidad: ro.brandConciliable.lineas, Importe: ro.brandConciliable.monto, Detalle: "Líneas" },
    { Concepto: "Trade excluido", Cantidad: ro.tradeExcluido.lineas, Importe: ro.tradeExcluido.monto, Detalle: "Líneas" },
    { Concepto: "Trade en OC del seguimiento", Cantidad: ro.tradeEnSeguimiento.lineas, Importe: ro.tradeEnSeguimiento.monto, Detalle: "Líneas" },
    { Concepto: "Institucional sumado", Cantidad: ro.institucional.lineas, Importe: ro.institucional.monto, Detalle: "Líneas" },
    { Concepto: "Brand sin OC (ajustes)", Cantidad: ro.brandSinOc.lineas, Importe: ro.brandSinOc.monto, Detalle: "Líneas" },
    { Concepto: "Owner vacío en OC del seguimiento", Cantidad: ro.ownerVacioEnSeguimiento.lineas, Importe: ro.ownerVacioEnSeguimiento.monto, Detalle: "Líneas" },
    { Concepto: "OC solo en SAP", Cantidad: r.soloEnSap.length, Importe: r.soloEnSap.reduce((a, s) => a + Math.round(s.monto * 100), 0) / 100, Detalle: null },
    { Concepto: "Provisiones propuestas", Cantidad: r.provisiones.length, Importe: r.montoProvisiones, Detalle: null },
    { Concepto: "Tiempo ahorrado (min)", Cantidad: r.minutosAhorrados, Importe: null, Detalle: `${(r.minutosAhorrados / 60).toFixed(1)} h` },
  ]
  hoja(libro, "Resumen", resumen, ["Concepto", "Cantidad", "Importe", "Detalle"])

  const conciliacion = r.resultados.map((x) => ({
    OC: x.oc ?? x.clave,
    "Proveedor seguimiento": x.proveedorSeguimiento,
    "Proveedor Finanzas": x.proveedoresFinanzas.join(", ") || null,
    "Importe seguimiento": x.importeSeguimiento,
    "Importe total Finanzas": x.importeFinanzas,
    Diferencia: x.diferencia,
    MIGO: x.migoPresente === null ? "—" : x.migoPresente ? "Presente" : "Ausente",
    "Owner Finanzas": [...new Set(x.ownersFinanzas.map((o) => o ?? "VACÍO"))].join(", ") || null,
    "Owner esperado": OWNER_BRAND,
    Estados: x.estados.join(", "),
    Tratamiento: x.tratamiento,
    Explicación: [x.explicacion, ...x.avisos].join(" · "),
    "Filas de origen": filasOrigen(x),
  }))
  hoja(libro, "Conciliacion", conciliacion, Object.keys(conciliacion[0] ?? { OC: "" }))

  const noEnc = r.resultados
    .filter((x) => x.estados.includes("NO_ENCONTRADO_EN_FINANZAS"))
    .map((x) => {
      const f = x.filasSeguimiento[0]
      return {
        OC: x.oc,
        Proveedor: x.proveedorSeguimiento,
        Importe: x.importeSeguimiento,
        "Fecha entrega esperada": fecha(f.fechaEntrega),
        MIGO: f.migo,
        Factura: f.factura,
        Cuenta: f.cuenta,
        Concepto: f.concepto,
        Iniciativa: f.iniciativa,
        Observaciones: f.observaciones,
        Tratamiento: x.tratamiento,
        "Decisión provisión": x.provision ? ETIQUETA_DECISION[decisionesProvision[x.clave] ?? "pendiente"] : null,
        "Fila seguimiento": f.fila,
      }
    })
  hoja(libro, "No_encontrados", noEnc, [
    "OC", "Proveedor", "Importe", "Fecha entrega esperada", "MIGO", "Factura", "Cuenta", "Concepto",
    "Iniciativa", "Observaciones", "Tratamiento", "Decisión provisión", "Fila seguimiento",
  ])

  const dif = r.resultados
    .filter((x) => x.estados.includes("DIFERENCIA_DE_IMPORTE") || x.estados.includes("DIFERENCIA_DE_PROVEEDOR"))
    .map((x) => ({
      OC: x.oc,
      Estados: x.estados.join(", "),
      "Importe seguimiento": x.importeSeguimiento,
      "Importe Finanzas": x.importeFinanzas,
      Diferencia: x.diferencia,
      "Proveedor seguimiento": x.proveedorSeguimiento,
      "Proveedor Finanzas": x.proveedoresFinanzas.join(", "),
      Explicación: x.explicacion,
      "Filas de origen": filasOrigen(x),
    }))
  hoja(libro, "Diferencias", dif, [
    "OC", "Estados", "Importe seguimiento", "Importe Finanzas", "Diferencia",
    "Proveedor seguimiento", "Proveedor Finanzas", "Explicación", "Filas de origen",
  ])

  const imput = r.resultados
    .filter((x) => x.estados.includes("INCONSISTENCIA_DE_IMPUTACION") || x.estados.includes("OWNER_NO_INFORMADO"))
    .map((x) => ({
      OC: x.oc,
      "Owner encontrado": [...new Set(x.ownersFinanzas.map((o) => o ?? "VACÍO"))].join(", "),
      "Owner esperado": OWNER_BRAND,
      Estados: x.estados.join(", "),
      "Importe Finanzas": x.importeFinanzas,
      Explicación: x.explicacion,
      "Filas de origen": filasOrigen(x),
    }))
  hoja(libro, "Imputacion_OWNER", imput, [
    "OC", "Owner encontrado", "Owner esperado", "Estados", "Importe Finanzas", "Explicación", "Filas de origen",
  ])

  const detalle = r.resultados.flatMap((x) =>
    x.lineasFinanzas.map((l) => ({
      OC: l.oc,
      documento_financiero_id: l.documentoFinanciero,
      tipo_documento_financiero: l.tipoDocumento,
      migo_id: l.migo,
      fecha_contabilizacion: fecha(l.fechaContabilizacion),
      proveedor_id: l.proveedor,
      owner_finanzas: l.owner,
      monto_contabilizado_ars: l.monto,
      "Fila Finanzas": l.fila,
    })),
  )
  hoja(libro, "Detalle_Finanzas", detalle, [
    "OC", "documento_financiero_id", "tipo_documento_financiero", "migo_id", "fecha_contabilizacion",
    "proveedor_id", "owner_finanzas", "monto_contabilizado_ars", "Fila Finanzas",
  ])

  const revisiones: Fila[] = [
    ...r.repetidas.map((rep) => ({
      Tipo: "OC repetida en seguimiento",
      OC: rep.oc,
      Importe: rep.suma,
      Detalle: rep.lectura,
      Decisión: decisionesRepetidas[rep.oc]
        ? { sumar: "Sumar", duplicado: "Contar una vez (duplicado)", revisar: "Revisar con Administración" }[decisionesRepetidas[rep.oc]]
        : "Pendiente",
    })),
    ...r.resultados
      .filter((x) => x.estados.includes("OC_CON_MULTIPLES_PROVEEDORES") || x.estados.includes("DATOS_INSUFICIENTES_PARA_CONCILIAR") || (x.estados.includes("REQUIERE_REVISION_MANUAL") && !x.estados.includes("OC_REPETIDA_EN_SEGUIMIENTO")))
      .map((x) => ({
        Tipo: x.estados.includes("OC_CON_MULTIPLES_PROVEEDORES")
          ? "Múltiples proveedores"
          : x.estados.includes("DATOS_INSUFICIENTES_PARA_CONCILIAR")
            ? "Datos insuficientes"
            : "Caso ambiguo",
        OC: x.oc ?? x.clave,
        Importe: x.importeSeguimiento,
        Detalle: x.explicacion,
        Decisión: null,
      })),
    ...r.soloEnSap.map((s) => ({
      Tipo: "Solo en SAP",
      OC: s.oc,
      Importe: s.monto,
      Detalle: `Brand Marketing en Finanzas, ${s.lineas.length} línea(s), proveedor ${s.proveedores.join(", ")}; filas ${s.lineas.map((l) => l.fila).join(", ")}`,
      Decisión: null,
    })),
  ]
  hoja(libro, "Revisiones_Manuales", revisiones, ["Tipo", "OC", "Importe", "Detalle", "Decisión"])

  writeFile(libro, `resultados_conciliacion_${aaaamm(r.fechaCorte)}.xlsx`)
}
