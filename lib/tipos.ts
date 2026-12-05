export type Estado =
  | "CONCILIADO"
  | "NO_ENCONTRADO_EN_FINANZAS"
  | "DIFERENCIA_DE_IMPORTE"
  | "DIFERENCIA_DE_PROVEEDOR"
  | "INCONSISTENCIA_DE_IMPUTACION"
  | "OWNER_NO_INFORMADO"
  | "OC_CON_MULTIPLES_PROVEEDORES"
  | "OC_REPETIDA_EN_SEGUIMIENTO"
  | "DATOS_INSUFICIENTES_PARA_CONCILIAR"
  | "REQUIERE_REVISION_MANUAL"

export type Tratamiento =
  | "Conciliado"
  | "Propuesta de provisión"
  | "Revisar impacto con Administración"
  | "Pendiente, sin acción"
  | "Corrección con Administración"
  | "Revisión manual"
  | "Decisión pendiente"

export interface FilaSeguimiento {
  fila: number
  oc: string | null
  monto: number | null
  proveedor: string | null
  fechaEntrega: Date | null
  migo: string | null
  mesMigo: Date | null
  factura: string | null
  mesOc: Date | null
  ordenControlling: string | null
  cuenta: string | null
  concepto: string | null
  iniciativa: string | null
  paquete: string | null
  subpaquete: string | null
  observaciones: string | null
}

export interface LineaFinanzas {
  fila: number
  oc: string | null
  monto: number | null
  proveedor: string | null
  owner: string | null
  migo: string | null
  documentoFinanciero: string | null
  tipoDocumento: string | null
  fechaContabilizacion: Date | null
  mesContabilizacion: string | null
  periodoFiscal: string | null
  ordenControlling: string | null
  centroCosto: string | null
  cuentaContable: string | null
  marca: string | null
  unidadNegocio: string | null
  detalleOwner: string | null
}

export interface CalidadArchivo {
  filas: number
  espaciosLimpiados: number
  sinOc: number
  sinMonto: number
  sinProveedor: number
  montosInvalidos: number
}

export interface ArchivoSeguimiento {
  nombre: string
  filas: FilaSeguimiento[]
  calidad: CalidadArchivo
}

export interface ArchivoFinanzas {
  nombre: string
  lineas: LineaFinanzas[]
  calidad: CalidadArchivo & { ownersVacios: number; ownersDesconocidos: number }
}

export type DecisionRepetida = "sumar" | "duplicado" | "revisar"
export type DecisionProvision = "pendiente" | "aprobada" | "rechazada" | "info"

export interface ResultadoOC {
  clave: string
  oc: string | null
  estados: Estado[]
  tratamiento: Tratamiento
  explicacion: string
  avisos: string[]
  proveedorSeguimiento: string | null
  proveedoresFinanzas: string[]
  ownersFinanzas: (string | null)[]
  importeSeguimiento: number | null
  importeFinanzas: number | null
  diferencia: number | null
  migoPresente: boolean | null
  filasSeguimiento: FilaSeguimiento[]
  lineasFinanzas: LineaFinanzas[]
  provision: boolean
  diasVencida: number | null
}

export interface Bucket {
  lineas: number
  monto: number
}

export interface ResumenOwner {
  brandConciliable: Bucket
  tradeExcluido: Bucket
  tradeEnSeguimiento: Bucket
  otrosEnSeguimiento: Bucket
  institucional: Bucket
  brandSinOc: Bucket
  ownerVacioEnSeguimiento: Bucket
  ownerVacioFuera: Bucket
  otrosFuera: Bucket
}

export interface SoloEnSap {
  oc: string
  proveedores: string[]
  monto: number
  lineas: LineaFinanzas[]
}

export interface SugerenciaRepetida {
  oc: string
  recomendada: DecisionRepetida
  lectura: string
  suma: number
  importeFinanzas: number | null
}

export interface ResultadoConciliacion {
  fechaCorte: Date
  resultados: ResultadoOC[]
  resumenOwner: ResumenOwner
  soloEnSap: SoloEnSap[]
  repetidas: SugerenciaRepetida[]
  conteoEstados: Record<Estado, number>
  ocProcesadas: number
  conciliadas: number
  porcentajeConciliado: number
  hallazgos: number
  provisiones: ResultadoOC[]
  montoProvisiones: number
  minutosAhorrados: number
}
