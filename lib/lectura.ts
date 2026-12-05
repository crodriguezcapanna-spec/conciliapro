import { read, utils } from "xlsx"
import { OWNERS_CONOCIDOS } from "./conciliacion"
import type {
  ArchivoFinanzas,
  ArchivoSeguimiento,
  CalidadArchivo,
  FilaSeguimiento,
  LineaFinanzas,
} from "./tipos"

export const COLUMNAS_SEGUIMIENTO = [
  "orden_compra_id",
  "monto_seguimiento_ars",
  "proveedor_id",
  "fecha_entrega_esperada",
  "documento_migo_id",
  "mes_migo",
  "factura_fc_id",
  "mes_orden_compra",
  "orden_controlling_id",
  "cuenta_mayor_o_pep_id",
  "concepto_gasto",
  "iniciativa",
  "paquete",
  "subpaquete",
  "observaciones",
] as const

export const COLUMNAS_FINANZAS = [
  "orden_compra_id",
  "monto_contabilizado_ars",
  "proveedor_id",
  "owner_finanzas",
  "migo_id",
  "documento_financiero_id",
  "tipo_documento_financiero",
  "fecha_contabilizacion",
  "mes_contabilizacion",
  "periodo_fiscal",
  "orden_controlling_id",
  "centro_costo_id",
  "cuenta_contable_id",
  "marca_id",
  "unidad_negocio",
  "detalle_owner_finanzas",
] as const

const HOJA = "Datos"
const FILA_ENCABEZADOS = 3

export class ErrorArchivo extends Error {}

type Celda = string | number | boolean | Date | null

function nuevaCalidad(): CalidadArchivo {
  return { filas: 0, espaciosLimpiados: 0, sinOc: 0, sinMonto: 0, sinProveedor: 0, montosInvalidos: 0 }
}

function texto(valor: Celda, calidad: CalidadArchivo, mayus = false): string | null {
  if (valor === null || valor === undefined) return null
  const crudo = valor instanceof Date ? valor.toISOString() : String(valor)
  const limpio = crudo.trim()
  if (limpio !== crudo) calidad.espaciosLimpiados += 1
  if (limpio === "") return null
  return mayus ? limpio.toUpperCase() : limpio
}

function monto(valor: Celda, calidad: CalidadArchivo): number | null {
  if (valor === null || valor === undefined) return null
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null
  const s = String(valor).trim().replace(/\$/g, "").replace(/\s/g, "")
  if (s === "") return null
  let normal = s
  if (/^-?\d{1,3}(\.\d{3})*(,\d+)?$/.test(s) || /^-?\d+,\d+$/.test(s)) {
    normal = s.replace(/\./g, "").replace(",", ".")
  } else if (/^-?\d{1,3}(,\d{3})*(\.\d+)?$/.test(s)) {
    normal = s.replace(/,/g, "")
  }
  const n = Number(normal)
  if (!Number.isFinite(n)) {
    calidad.montosInvalidos += 1
    return null
  }
  return n
}

function fechaExcel(valor: Celda): Date | null {
  if (valor === null || valor === undefined || valor === "") return null
  if (valor instanceof Date) return new Date(Date.UTC(valor.getFullYear(), valor.getMonth(), valor.getDate()))
  if (typeof valor === "number") {
    return new Date(Date.UTC(1899, 11, 30) + Math.round(valor) * 86_400_000)
  }
  const s = String(valor).trim()
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s)
  if (dmy) return new Date(Date.UTC(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])))
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s)
  if (iso) return new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])))
  return null
}

function leerTabla(buffer: ArrayBuffer, etiqueta: string, requeridas: readonly string[]) {
  let libro
  try {
    libro = read(buffer, { type: "array" })
  } catch {
    throw new ErrorArchivo(`No pudimos abrir el archivo de ${etiqueta}. Verificá que sea un Excel (.xlsx) válido.`)
  }
  const hoja = libro.Sheets[HOJA]
  if (!hoja) {
    throw new ErrorArchivo(
      `El archivo de ${etiqueta} no tiene una hoja llamada "${HOJA}". Hojas encontradas: ${libro.SheetNames.join(", ")}.`,
    )
  }
  const filas = utils.sheet_to_json<Celda[]>(hoja, { header: 1, raw: true, defval: null, blankrows: true })
  const encabezados = (filas[FILA_ENCABEZADOS - 1] ?? []).map((h) =>
    h === null ? "" : String(h).trim().toLowerCase(),
  )
  if (encabezados.every((h) => h === "")) {
    throw new ErrorArchivo(
      `En el archivo de ${etiqueta} no encontramos encabezados en la fila ${FILA_ENCABEZADOS}. Los títulos de columna tienen que estar en la fila 3 y los datos desde la fila 4.`,
    )
  }
  const faltantes = requeridas.filter((c) => !encabezados.includes(c))
  if (faltantes.length) {
    throw new ErrorArchivo(
      faltantes.length === 1
        ? `Al archivo de ${etiqueta} le falta la columna \`${faltantes[0]}\`.`
        : `Al archivo de ${etiqueta} le faltan las columnas ${faltantes.map((c) => `\`${c}\``).join(", ")}.`,
    )
  }
  const indice = Object.fromEntries(requeridas.map((c) => [c, encabezados.indexOf(c)]))
  const registros: { fila: number; get: (c: string) => Celda }[] = []
  for (let i = FILA_ENCABEZADOS; i < filas.length; i++) {
    const fila = filas[i] ?? []
    if (fila.every((v) => v === null || (typeof v === "string" && v.trim() === ""))) continue
    registros.push({ fila: i + 1, get: (c) => fila[indice[c]] ?? null })
  }
  return registros
}

export function leerSeguimiento(buffer: ArrayBuffer, nombre: string): ArchivoSeguimiento {
  const registros = leerTabla(buffer, "Seguimiento interno", COLUMNAS_SEGUIMIENTO)
  const calidad = nuevaCalidad()
  const filas: FilaSeguimiento[] = registros.map(({ fila, get }) => {
    const r: FilaSeguimiento = {
      fila,
      oc: texto(get("orden_compra_id"), calidad, true),
      monto: monto(get("monto_seguimiento_ars"), calidad),
      proveedor: texto(get("proveedor_id"), calidad, true),
      fechaEntrega: fechaExcel(get("fecha_entrega_esperada")),
      migo: texto(get("documento_migo_id"), calidad),
      mesMigo: fechaExcel(get("mes_migo")),
      factura: texto(get("factura_fc_id"), calidad),
      mesOc: fechaExcel(get("mes_orden_compra")),
      ordenControlling: texto(get("orden_controlling_id"), calidad),
      cuenta: texto(get("cuenta_mayor_o_pep_id"), calidad),
      concepto: texto(get("concepto_gasto"), calidad),
      iniciativa: texto(get("iniciativa"), calidad),
      paquete: texto(get("paquete"), calidad),
      subpaquete: texto(get("subpaquete"), calidad),
      observaciones: texto(get("observaciones"), calidad),
    }
    if (!r.oc) calidad.sinOc += 1
    if (r.monto === null) calidad.sinMonto += 1
    if (!r.proveedor) calidad.sinProveedor += 1
    return r
  })
  calidad.filas = filas.length
  return { nombre, filas, calidad }
}

export function leerFinanzas(buffer: ArrayBuffer, nombre: string): ArchivoFinanzas {
  const registros = leerTabla(buffer, "Finanzas", COLUMNAS_FINANZAS)
  const calidad = { ...nuevaCalidad(), ownersVacios: 0, ownersDesconocidos: 0 }
  const lineas: LineaFinanzas[] = registros.map(({ fila, get }) => {
    const l: LineaFinanzas = {
      fila,
      oc: texto(get("orden_compra_id"), calidad, true),
      monto: monto(get("monto_contabilizado_ars"), calidad),
      proveedor: texto(get("proveedor_id"), calidad, true),
      owner: texto(get("owner_finanzas"), calidad, true),
      migo: texto(get("migo_id"), calidad),
      documentoFinanciero: texto(get("documento_financiero_id"), calidad),
      tipoDocumento: texto(get("tipo_documento_financiero"), calidad, true),
      fechaContabilizacion: fechaExcel(get("fecha_contabilizacion")),
      mesContabilizacion: texto(get("mes_contabilizacion"), calidad),
      periodoFiscal: texto(get("periodo_fiscal"), calidad),
      ordenControlling: texto(get("orden_controlling_id"), calidad),
      centroCosto: texto(get("centro_costo_id"), calidad),
      cuentaContable: texto(get("cuenta_contable_id"), calidad),
      marca: texto(get("marca_id"), calidad),
      unidadNegocio: texto(get("unidad_negocio"), calidad),
      detalleOwner: texto(get("detalle_owner_finanzas"), calidad),
    }
    if (!l.oc) calidad.sinOc += 1
    if (l.monto === null) calidad.sinMonto += 1
    if (!l.proveedor) calidad.sinProveedor += 1
    if (!l.owner) calidad.ownersVacios += 1
    else if (!OWNERS_CONOCIDOS.includes(l.owner)) calidad.ownersDesconocidos += 1
    return l
  })
  calidad.filas = lineas.length
  return { nombre, lineas, calidad }
}
