# AI Budget Controller

Aplicación web que concilia el seguimiento presupuestario interno de Brand Marketing con el reporte de Finanzas (SAP), detecta desvíos y propone provisiones para que una persona las apruebe.

Trabajo final de la materia IA Generativa del MBA UCEMA. **Todos los datos del repositorio son ficticios o anonimizados.**

**App publicada:** https://v0-theconciliator.vercel.app

---

## El problema
Marketing controla su presupuesto con dos fuentes: su planilla de órdenes de compra (OC) y el extracto de SAP que envía Finanzas. Conciliarlas a mano lleva unos 5 minutos por OC y deja pasar errores: gastos no impactados, diferencias de importe o de proveedor, imputaciones a otro owner y provisiones omitidas al cierre.

## Cómo se usa
1. **Cargar archivos.** Se suben los dos Excel (o se usan los de ejemplo) y se elige la fecha de corte.
2. **Resultados.** KPIs, calidad de datos, resumen por owner y una tabla de hallazgos con la explicación de cada OC.
3. **Decisiones.** La persona resuelve las OC repetidas y aprueba, rechaza o pide información sobre cada provisión propuesta.
4. **Salidas.** Se descargan el archivo de provisiones (formato de Finanzas, solo las aprobadas) y el Excel de resultados, y se generan el resumen ejecutivo y los borradores de mail para Administración y para el owner.

## Dónde interviene la IA
| Etapa | Herramienta | Qué hace |
|---|---|---|
| Definición de reglas y prototipo | Claude Code | Armó `reglas.md`, la dummy data con casos controlados y el motor de referencia que validó los resultados |
| Construcción de la app | v0 | Generó esta app a partir de un prompt con las reglas y la prueba de aceptación |
| Uso diario | Claude (API de Anthropic) | Redacta el resumen ejecutivo y los mails a partir de los resultados ya calculados |

**La IA no decide ni calcula.** El cruce, los importes y los estados salen de código determinístico (`lib/conciliacion.ts`), con comparación en centavos y tolerancia cero. Si no hay API key configurada, los textos se arman con plantillas.

## Reglas de negocio
Están en [`reglas.md`](reglas.md). En resumen:
- **Primer filtro, el owner:** Brand Marketing se concilia, Trade Marketing se excluye e Institucional (producto sin cargo) solo se suma.
- **Cruce por OC + importe + proveedor.** Si Finanzas tiene varias líneas de una misma OC, se suman.
- **Entrega vencida** sin recepción (MIGO), sin factura y sin impacto en Finanzas: se propone una provisión.
- **Se marcan para revisión:** las OC repetidas, las que tienen varios proveedores y las que tienen datos faltantes. Nunca se resuelven solas.

## Privacidad y control
- Los Excel se procesan en el navegador: no se suben a ningún servidor.
- La IA recibe solo los resultados calculados, no los archivos.
- No modifica SAP, no envía mails y no aprueba provisiones: todo requiere una decisión humana.

## Tecnología
Next.js · TypeScript · Tailwind y shadcn/ui · SheetJS (lectura y escritura de Excel) · AI SDK con Claude · Vercel.

## Para desarrollar
```bash
pnpm install
pnpm dev
```
Para que la IA redacte, configurá `ANTHROPIC_API_KEY` en Vercel (Settings → Environment Variables). Nunca la subas al repositorio.

Después de cada cambio en la lógica, verificá los resultados contra la prueba de aceptación de [`CLAUDE.md`](CLAUDE.md).
