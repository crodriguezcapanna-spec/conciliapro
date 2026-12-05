const formatoMoneda = new Intl.NumberFormat("es-AR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function aCentavos(valor: number): number {
  return Math.round(valor * 100)
}

export function moneda(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return "—"
  const signo = valor < 0 ? "-" : ""
  return `${signo}$${formatoMoneda.format(Math.abs(valor))}`
}

export function numero(valor: number, decimales = 0): string {
  return new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  }).format(valor)
}

export function fecha(valor: Date | null | undefined): string {
  if (!valor) return "—"
  const d = String(valor.getUTCDate()).padStart(2, "0")
  const m = String(valor.getUTCMonth() + 1).padStart(2, "0")
  return `${d}/${m}/${valor.getUTCFullYear()}`
}

export function aaaamm(valor: Date): string {
  return `${valor.getUTCFullYear()}${String(valor.getUTCMonth() + 1).padStart(2, "0")}`
}

export function fechaIso(valor: Date): string {
  return valor.toISOString().slice(0, 10)
}

export function desdeIso(valor: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor)
  if (!m) return null
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
}

export function ultimoDiaMesAnterior(hoy = new Date()): Date {
  return new Date(Date.UTC(hoy.getFullYear(), hoy.getMonth(), 0))
}
