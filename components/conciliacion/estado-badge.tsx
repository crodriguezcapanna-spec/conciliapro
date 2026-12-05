import { cn } from "@/lib/utils"
import type { Estado } from "@/lib/tipos"

export const ETIQUETA_ESTADO: Record<Estado, string> = {
  CONCILIADO: "Conciliado",
  NO_ENCONTRADO_EN_FINANZAS: "No encontrado en Finanzas",
  DIFERENCIA_DE_IMPORTE: "Diferencia de importe",
  DIFERENCIA_DE_PROVEEDOR: "Diferencia de proveedor",
  INCONSISTENCIA_DE_IMPUTACION: "Mal imputada",
  OWNER_NO_INFORMADO: "Owner no informado",
  OC_CON_MULTIPLES_PROVEEDORES: "Múltiples proveedores",
  OC_REPETIDA_EN_SEGUIMIENTO: "OC repetida",
  DATOS_INSUFICIENTES_PARA_CONCILIAR: "Datos insuficientes",
  REQUIERE_REVISION_MANUAL: "Revisión manual",
}

const PUNTO: Record<Estado, string> = {
  CONCILIADO: "bg-ok",
  NO_ENCONTRADO_EN_FINANZAS: "bg-warn",
  OC_REPETIDA_EN_SEGUIMIENTO: "bg-warn",
  OC_CON_MULTIPLES_PROVEEDORES: "bg-warn",
  DIFERENCIA_DE_IMPORTE: "bg-alert",
  DIFERENCIA_DE_PROVEEDOR: "bg-alert",
  INCONSISTENCIA_DE_IMPUTACION: "bg-bad",
  OWNER_NO_INFORMADO: "bg-bad",
  DATOS_INSUFICIENTES_PARA_CONCILIAR: "bg-neutral-dot",
  REQUIERE_REVISION_MANUAL: "bg-neutral-dot",
}

export function EstadoBadge({ estado, className }: { estado: Estado; className?: string }) {
  return (
    <span
      title={estado}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-card px-2 py-0.5 text-xs font-medium text-foreground",
        className,
      )}
    >
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", PUNTO[estado])} />
      {ETIQUETA_ESTADO[estado]}
    </span>
  )
}
