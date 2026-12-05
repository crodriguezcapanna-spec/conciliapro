"use client"

import { useMemo, useState } from "react"
import { conciliar } from "@/lib/conciliacion"
import { fechaIso, desdeIso, ultimoDiaMesAnterior } from "@/lib/formato"
import type {
  ArchivoFinanzas,
  ArchivoSeguimiento,
  DecisionProvision,
  DecisionRepetida,
} from "@/lib/tipos"
import { Encabezado } from "./encabezado"
import { IndicadorPasos, type Paso } from "./indicador-pasos"
import { PasoCarga } from "./paso-carga"
import { PasoResultados } from "./paso-resultados"
import { PasoDecisiones } from "./paso-decisiones"
import { PasoSalidas } from "./paso-salidas"

export function BudgetController() {
  const [paso, setPaso] = useState<Paso>(1)
  const [seguimiento, setSeguimiento] = useState<ArchivoSeguimiento | null>(null)
  const [finanzas, setFinanzas] = useState<ArchivoFinanzas | null>(null)
  const [fechaCorteTexto, setFechaCorteTexto] = useState(() => fechaIso(ultimoDiaMesAnterior()))
  const [corteEjecutado, setCorteEjecutado] = useState<Date | null>(null)
  const [decisionesRepetidas, setDecisionesRepetidas] = useState<Record<string, DecisionRepetida>>({})
  const [decisionesProvision, setDecisionesProvision] = useState<Record<string, DecisionProvision>>({})

  const resultado = useMemo(() => {
    if (!seguimiento || !finanzas || !corteEjecutado) return null
    return conciliar(seguimiento, finanzas, corteEjecutado, decisionesRepetidas)
  }, [seguimiento, finanzas, corteEjecutado, decisionesRepetidas])

  const ejecutar = () => {
    const corte = desdeIso(fechaCorteTexto)
    if (!corte) return
    setCorteEjecutado(corte)
    setDecisionesRepetidas({})
    setDecisionesProvision({})
    setPaso(2)
  }

  const pendientes = resultado
    ? resultado.repetidas.filter((r) => !decisionesRepetidas[r.oc]).length +
      resultado.provisiones.filter((p) => !decisionesProvision[p.clave] || decisionesProvision[p.clave] === "pendiente").length
    : 0

  return (
    <div className="flex min-h-dvh flex-col">
      <Encabezado />
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 md:px-6">
        <IndicadorPasos paso={paso} habilitado={resultado !== null} pendientes={pendientes} onCambiar={setPaso} />
        {paso === 1 && (
          <PasoCarga
            seguimiento={seguimiento}
            finanzas={finanzas}
            fechaCorte={fechaCorteTexto}
            onSeguimiento={setSeguimiento}
            onFinanzas={setFinanzas}
            onFechaCorte={setFechaCorteTexto}
            onEjecutar={ejecutar}
          />
        )}
        {paso === 2 && resultado && seguimiento && finanzas && (
          <PasoResultados resultado={resultado} seguimiento={seguimiento} finanzas={finanzas} onSiguiente={() => setPaso(3)} />
        )}
        {paso === 3 && resultado && (
          <PasoDecisiones
            resultado={resultado}
            decisionesRepetidas={decisionesRepetidas}
            decisionesProvision={decisionesProvision}
            onDecidirRepetida={(oc, d) => setDecisionesRepetidas((prev) => ({ ...prev, [oc]: d }))}
            onDecidirProvision={(clave, d) => setDecisionesProvision((prev) => ({ ...prev, [clave]: d }))}
            onSiguiente={() => setPaso(4)}
          />
        )}
        {paso === 4 && resultado && (
          <PasoSalidas
            resultado={resultado}
            decisionesProvision={decisionesProvision}
            decisionesRepetidas={decisionesRepetidas}
          />
        )}
      </main>
      <footer className="border-t border-border">
        <p className="mx-auto max-w-7xl px-4 py-4 text-xs leading-relaxed text-muted-foreground md:px-6">
          Los importes salen de un cálculo exacto sobre los archivos cargados. Las provisiones y los mails requieren
          aprobación humana.
        </p>
      </footer>
    </div>
  )
}
