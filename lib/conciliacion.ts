import { aCentavos, fecha, moneda } from "./formato"
import type {
  ArchivoFinanzas,
  ArchivoSeguimiento,
  Bucket,
  DecisionRepetida,
  Estado,
  FilaSeguimiento,
  LineaFinanzas,
  ResultadoConciliacion,
  ResultadoOC,
  ResumenOwner,
  SoloEnSap,
  SugerenciaRepetida,
  Tratamiento,
} from "./tipos"

export const OWNER_BRAND = "BRAND MARKETING"
export const OWNER_TRADE = "TRADE MARKETING"
export const OWNER_INSTITUCIONAL = "INSTITUCIONAL"
export const OWNERS_CONOCIDOS = [OWNER_BRAND, OWNER_TRADE, OWNER_INSTITUCIONAL]
export const MINUTOS_POR_OC = 5
const MS_POR_DIA = 86_400_000

export const TODOS_LOS_ESTADOS: Estado[] = [
  "CONCILIADO",
  "NO_ENCONTRADO_EN_FINANZAS",
  "DIFERENCIA_DE_IMPORTE",
  "DIFERENCIA_DE_PROVEEDOR",
  "INCONSISTENCIA_DE_IMPUTACION",
  "OWNER_NO_INFORMADO",
  "OC_CON_MULTIPLES_PROVEEDORES",
  "OC_REPETIDA_EN_SEGUIMIENTO",
  "DATOS_INSUFICIENTES_PARA_CONCILIAR",
  "REQUIERE_REVISION_MANUAL",
]

function bucket(): Bucket {
  return { lineas: 0, monto: 0 }
}

function sumarBucket(b: Bucket, monto: number | null) {
  b.lineas += 1
  b.monto = (aCentavos(b.monto) + aCentavos(monto ?? 0)) / 100
}

export function sumaExacta(valores: (number | null)[]): number {
  return valores.reduce<number>((acc, v) => acc + aCentavos(v ?? 0), 0) / 100
}

function unicos<T>(valores: (T | null)[]): T[] {
  return [...new Set(valores.filter((v): v is T => v !== null))]
}

function filasIdenticas(a: FilaSeguimiento, b: FilaSeguimiento): boolean {
  return (
    a.monto !== null &&
    b.monto !== null &&
    aCentavos(a.monto) === aCentavos(b.monto) &&
    a.proveedor === b.proveedor &&
    a.fechaEntrega?.getTime() === b.fechaEntrega?.getTime() &&
    a.concepto === b.concepto &&
    a.iniciativa === b.iniciativa &&
    a.migo === b.migo &&
    a.factura === b.factura
  )
}

export function sugerirRepetida(
  oc: string,
  filas: FilaSeguimiento[],
  lineas: LineaFinanzas[],
): SugerenciaRepetida {
  const suma = sumaExacta(filas.map((f) => f.monto))
  const importeFinanzas = lineas.length ? sumaExacta(lineas.map((l) => l.monto)) : null
  if (importeFinanzas === null) {
    return {
      oc,
      suma,
      importeFinanzas,
      recomendada: "revisar",
      lectura: "La OC no figura en Finanzas: no hay contra qué comparar. Conviene revisarla con Administración.",
    }
  }
  const finCent = aCentavos(importeFinanzas)
  if (aCentavos(suma) === finCent) {
    return {
      oc,
      suma,
      importeFinanzas,
      recomendada: "sumar",
      lectura: `La suma de las filas (${moneda(suma)}) coincide con Finanzas: parecen compromisos distintos.`,
    }
  }
  const coincidentes = filas.filter((f) => f.monto !== null && aCentavos(f.monto) === finCent)
  const todasIdenticas = filas.every((f) => filasIdenticas(f, filas[0]))
  if (coincidentes.length > 0 && todasIdenticas) {
    return {
      oc,
      suma,
      importeFinanzas,
      recomendada: "duplicado",
      lectura: `Una sola fila coincide con Finanzas (${moneda(importeFinanzas)}) y las filas son idénticas: parece una carga duplicada.`,
    }
  }
  return {
    oc,
    suma,
    importeFinanzas,
    recomendada: "revisar",
    lectura: `Ni la suma (${moneda(suma)}) ni una fila individual explican el importe de Finanzas (${moneda(importeFinanzas)}). Conviene revisarla con Administración.`,
  }
}

interface ContextoOC {
  clave: string
  oc: string | null
  filas: FilaSeguimiento[]
  lineas: LineaFinanzas[]
  fechaCorte: Date
  decision?: DecisionRepetida
}

function evaluarOC(ctx: ContextoOC): ResultadoOC {
  const { clave, oc, filas, lineas, fechaCorte, decision } = ctx
  const estados = new Set<Estado>()
  const avisos: string[] = []
  const frases: string[] = []
  let tratamiento: Tratamiento = "Conciliado"
  let provision = false
  let diasVencida: number | null = null

  const proveedoresSeg = unicos(filas.map((f) => f.proveedor))
  const proveedorSeguimiento = proveedoresSeg[0] ?? null
  const proveedoresFinanzas = unicos(lineas.map((l) => l.proveedor))
  const ownersFinanzas = [...new Set(lineas.map((l) => l.owner))]
  const importeFinanzas = lineas.length ? sumaExacta(lineas.map((l) => l.monto)) : null
  const migoPresente = lineas.length ? lineas.every((l) => l.migo !== null) : null

  const sinDatos = !oc || filas.some((f) => f.monto === null)
  const repetida = filas.length > 1
  let importeSeguimiento: number | null = null

  if (sinDatos) {
    estados.add("DATOS_INSUFICIENTES_PARA_CONCILIAR")
    tratamiento = "Revisión manual"
    frases.push(
      !oc
        ? `La fila ${filas[0].fila} del seguimiento no tiene N° de OC: no se puede cruzar con Finanzas.`
        : `La OC ${oc} no tiene monto en el seguimiento: no se puede comparar el importe.`,
    )
    importeSeguimiento = filas[0]?.monto ?? null
  } else if (repetida && (!decision || decision === "revisar")) {
    estados.add("OC_REPETIDA_EN_SEGUIMIENTO")
    estados.add("REQUIERE_REVISION_MANUAL")
    tratamiento = decision === "revisar" ? "Corrección con Administración" : "Decisión pendiente"
    frases.push(
      `La OC aparece en ${filas.length} filas del seguimiento (${filas.map((f) => moneda(f.monto)).join(" + ")}); ${
        decision === "revisar" ? "se revisa con Administración" : "falta decidir si se suman o es un duplicado"
      }.`,
    )
    importeSeguimiento = sumaExacta(filas.map((f) => f.monto))
  } else {
    importeSeguimiento =
      repetida && decision === "duplicado" ? filas[0].monto : sumaExacta(filas.map((f) => f.monto))
  }

  const comparar = !sinDatos && !(repetida && (!decision || decision === "revisar"))

  if (oc && !sinDatos && lineas.length === 0) {
    estados.add("NO_ENCONTRADO_EN_FINANZAS")
    const ref = filas[0]
    const conMigo = filas.some((f) => f.migo !== null)
    const conFactura = filas.some((f) => f.factura !== null)
    if (!ref.fechaEntrega) {
      estados.add("REQUIERE_REVISION_MANUAL")
      tratamiento = "Revisión manual"
      frases.push("No está en Finanzas y no tiene fecha de entrega esperada: requiere revisión manual.")
    } else if (ref.fechaEntrega.getTime() > fechaCorte.getTime()) {
      if (tratamiento === "Conciliado") tratamiento = "Pendiente, sin acción"
      frases.push(`No está en Finanzas, pero la entrega esperada (${fecha(ref.fechaEntrega)}) es posterior al corte.`)
    } else if (conMigo || conFactura) {
      if (tratamiento === "Conciliado") tratamiento = "Revisar impacto con Administración"
      const senales = [conMigo && "MIGO", conFactura && "factura"].filter(Boolean).join(" y ")
      frases.push(`El seguimiento registra ${senales}, pero la OC no está impactada en Finanzas.`)
    } else if (comparar) {
      tratamiento = "Propuesta de provisión"
      provision = true
      diasVencida = Math.round((fechaCorte.getTime() - ref.fechaEntrega.getTime()) / MS_POR_DIA)
      frases.push(
        `Entrega esperada ${fecha(ref.fechaEntrega)} sin recepción ni factura y sin impacto en Finanzas: se propone provisionar ${moneda(importeSeguimiento)}.`,
      )
    }
  }

  if (lineas.length > 0) {
    if (proveedoresFinanzas.length > 1) {
      estados.add("OC_CON_MULTIPLES_PROVEEDORES")
      estados.add("REQUIERE_REVISION_MANUAL")
      frases.push(`Finanzas tiene la OC con ${proveedoresFinanzas.length} proveedores (${proveedoresFinanzas.join(", ")}).`)
    } else if (proveedorSeguimiento !== (proveedoresFinanzas[0] ?? null)) {
      estados.add("DIFERENCIA_DE_PROVEEDOR")
      frases.push(
        `Proveedor en seguimiento ${proveedorSeguimiento ?? "vacío"} vs Finanzas ${proveedoresFinanzas[0] ?? "vacío"}.`,
      )
    }

    if (comparar && importeSeguimiento !== null && importeFinanzas !== null) {
      const dif = (aCentavos(importeSeguimiento) - aCentavos(importeFinanzas)) / 100
      if (dif !== 0) {
        estados.add("DIFERENCIA_DE_IMPORTE")
        frases.unshift(
          `Seguimiento ${moneda(importeSeguimiento)} vs Finanzas ${moneda(importeFinanzas)}: diferencia de ${moneda(dif)}.`,
        )
      }
    }

    const otros = unicos(ownersFinanzas).filter((o) => o !== OWNER_BRAND)
    if (otros.length > 0) {
      estados.add("INCONSISTENCIA_DE_IMPUTACION")
      frases.push(`En SAP está imputada a ${otros.join(", ")} y el owner esperado es ${OWNER_BRAND}.`)
    }
    if (ownersFinanzas.includes(null)) {
      estados.add("OWNER_NO_INFORMADO")
      frases.push("Finanzas no informa owner en al menos una línea de la OC.")
    }
    const sinMigo = lineas.filter((l) => l.migo === null).length
    if (sinMigo > 0) {
      avisos.push(
        sinMigo === lineas.length
          ? "Finanzas no presenta referencia MIGO"
          : `Finanzas no presenta referencia MIGO en ${sinMigo} de ${lineas.length} líneas`,
      )
    }
  }

  if (estados.size === 0) {
    estados.add("CONCILIADO")
    tratamiento = "Conciliado"
    const extra = repetida ? ` (${decision === "sumar" ? "filas sumadas" : "contada una vez"} por decisión del usuario)` : ""
    frases.push(
      `Seguimiento ${moneda(importeSeguimiento)} vs Finanzas ${moneda(importeFinanzas)} en ${lineas.length} línea${lineas.length === 1 ? "" : "s"}; proveedor ${proveedorSeguimiento}: coinciden${extra}.`,
    )
  } else if (
    tratamiento === "Conciliado" &&
    [...estados].some((e) =>
      ["DIFERENCIA_DE_IMPORTE", "DIFERENCIA_DE_PROVEEDOR", "INCONSISTENCIA_DE_IMPUTACION", "OWNER_NO_INFORMADO"].includes(e),
    )
  ) {
    tratamiento = "Corrección con Administración"
  }
  if (tratamiento === "Conciliado" && estados.has("REQUIERE_REVISION_MANUAL")) tratamiento = "Revisión manual"

  const diferencia =
    importeSeguimiento !== null && importeFinanzas !== null
      ? (aCentavos(importeSeguimiento) - aCentavos(importeFinanzas)) / 100
      : null

  return {
    clave,
    oc,
    estados: TODOS_LOS_ESTADOS.filter((e) => estados.has(e)),
    tratamiento,
    explicacion: frases.join(" "),
    avisos,
    proveedorSeguimiento,
    proveedoresFinanzas,
    ownersFinanzas,
    importeSeguimiento,
    importeFinanzas,
    diferencia,
    migoPresente,
    filasSeguimiento: filas,
    lineasFinanzas: lineas,
    provision,
    diasVencida,
  }
}

export function conciliar(
  seguimiento: ArchivoSeguimiento,
  finanzas: ArchivoFinanzas,
  fechaCorte: Date,
  decisiones: Record<string, DecisionRepetida> = {},
): ResultadoConciliacion {
  const gruposSeg = new Map<string, FilaSeguimiento[]>()
  const unidades: { clave: string; oc: string | null; filas: FilaSeguimiento[] }[] = []
  for (const fila of seguimiento.filas) {
    if (!fila.oc) {
      unidades.push({ clave: `SIN-OC-F${fila.fila}`, oc: null, filas: [fila] })
      continue
    }
    const grupo = gruposSeg.get(fila.oc)
    if (grupo) grupo.push(fila)
    else {
      const nuevo = [fila]
      gruposSeg.set(fila.oc, nuevo)
      unidades.push({ clave: fila.oc, oc: fila.oc, filas: nuevo })
    }
  }

  const resumenOwner: ResumenOwner = {
    brandConciliable: bucket(),
    tradeExcluido: bucket(),
    tradeEnSeguimiento: bucket(),
    otrosEnSeguimiento: bucket(),
    institucional: bucket(),
    brandSinOc: bucket(),
    ownerVacioEnSeguimiento: bucket(),
    ownerVacioFuera: bucket(),
    otrosFuera: bucket(),
  }
  const lineasPorOc = new Map<string, LineaFinanzas[]>()
  const soloSap = new Map<string, LineaFinanzas[]>()

  for (const linea of finanzas.lineas) {
    const enSeguimiento = linea.oc !== null && gruposSeg.has(linea.oc)
    if (enSeguimiento) {
      const lista = lineasPorOc.get(linea.oc!) ?? []
      lista.push(linea)
      lineasPorOc.set(linea.oc!, lista)
      if (linea.owner === OWNER_BRAND) sumarBucket(resumenOwner.brandConciliable, linea.monto)
      else if (linea.owner === OWNER_TRADE) sumarBucket(resumenOwner.tradeEnSeguimiento, linea.monto)
      else if (linea.owner === null) sumarBucket(resumenOwner.ownerVacioEnSeguimiento, linea.monto)
      else sumarBucket(resumenOwner.otrosEnSeguimiento, linea.monto)
      continue
    }
    if (linea.owner === OWNER_INSTITUCIONAL) sumarBucket(resumenOwner.institucional, linea.monto)
    else if (linea.owner === OWNER_TRADE) sumarBucket(resumenOwner.tradeExcluido, linea.monto)
    else if (linea.owner === OWNER_BRAND) {
      if (linea.oc) {
        const lista = soloSap.get(linea.oc) ?? []
        lista.push(linea)
        soloSap.set(linea.oc, lista)
      } else sumarBucket(resumenOwner.brandSinOc, linea.monto)
    } else if (linea.owner === null) sumarBucket(resumenOwner.ownerVacioFuera, linea.monto)
    else sumarBucket(resumenOwner.otrosFuera, linea.monto)
  }

  const resultados = unidades.map((u) =>
    evaluarOC({
      ...u,
      lineas: u.oc ? (lineasPorOc.get(u.oc) ?? []) : [],
      fechaCorte,
      decision: u.oc ? decisiones[u.oc] : undefined,
    }),
  )

  const repetidas = unidades
    .filter((u) => u.oc && u.filas.length > 1)
    .map((u) => sugerirRepetida(u.oc!, u.filas, lineasPorOc.get(u.oc!) ?? []))

  const soloEnSap: SoloEnSap[] = [...soloSap.entries()].map(([oc, lineas]) => ({
    oc,
    proveedores: unicos(lineas.map((l) => l.proveedor)),
    monto: sumaExacta(lineas.map((l) => l.monto)),
    lineas,
  }))

  const conteoEstados = Object.fromEntries(TODOS_LOS_ESTADOS.map((e) => [e, 0])) as Record<Estado, number>
  for (const r of resultados) for (const e of r.estados) conteoEstados[e] += 1

  const conciliadas = conteoEstados.CONCILIADO
  const ocProcesadas = resultados.length
  const provisiones = resultados.filter((r) => r.provision)

  return {
    fechaCorte,
    resultados,
    resumenOwner,
    soloEnSap,
    repetidas,
    conteoEstados,
    ocProcesadas,
    conciliadas,
    porcentajeConciliado: ocProcesadas ? (conciliadas / ocProcesadas) * 100 : 0,
    hallazgos: ocProcesadas - conciliadas + soloEnSap.length,
    provisiones,
    montoProvisiones: sumaExacta(provisiones.map((p) => p.importeSeguimiento)),
    minutosAhorrados: ocProcesadas * MINUTOS_POR_OC,
  }
}

export function textoProvision(r: ResultadoOC): string {
  const f = r.filasSeguimiento[0]
  const dias = r.diasVencida ?? 0
  return `Para el ${fecha(f.fechaEntrega)} se debería haber recibido ${f.concepto ?? "el gasto"} (${
    f.iniciativa ?? "sin iniciativa"
  }), pero la OC no marca recepción, no hay factura y no está impactada en Finanzas. Vencida hace ${dias} día${
    dias === 1 ? "" : "s"
  }.`
}
