# AI Budget Controller: app web (conciliapro)

Prototipo del trabajo final de IA Generativa (MBA UCEMA). Es una app Next.js que concilia el reporte de Finanzas (SAP) con el seguimiento interno de Brand Marketing, detecta desvíos y propone provisiones para que una persona las apruebe. Se publica en Vercel.

## Reglas de negocio
- **La fuente de verdad es `reglas.md`.** Leela antes de tocar la lógica y no cambies una regla sin confirmarlo con el equipo.
- `reglas.md` se escribió para el agente de Claude Code. Las secciones 1, 9 y 10 hablan de ese agente y de la carpeta `salida/`. En esta app, lo equivalente son las pantallas y las descargas. Las reglas de conciliación (secciones 2 a 8) se aplican igual.
- Si una regla cambia, actualizá `reglas.md` y el código en el mismo commit.

## Dónde está cada cosa
| Archivo | Qué hace |
|---|---|
| `lib/lectura.ts` | Lee los Excel (hoja `Datos`, encabezados en la fila 3), valida columnas y limpia datos |
| `lib/conciliacion.ts` | Toda la lógica: filtro por owner, cruce OC + monto + proveedor, estados, provisiones |
| `lib/exportar.ts` | Genera `provisiones_AAAAMM.xlsx` y `resultados_conciliacion_AAAAMM.xlsx` |
| `lib/redaccion.ts` | Arma los datos para el resumen y los mails, y la versión con plantilla |
| `app/api/redactar/route.ts` | Única llamada a IA (Claude): redacta el resumen y los mails |
| `components/conciliacion/` | Las 4 pantallas: carga, resultados, decisiones y salidas |
| `public/ejemplos/` | Dummy data anonimizada para el botón "Usar archivos de ejemplo" |

## Principios que no se negocian
- **Los importes los calcula el código, nunca la IA.** Se comparan en centavos enteros, con tolerancia cero.
- **La IA solo redacta** a partir de resultados ya calculados y no recibe los archivos. Si no hay `ANTHROPIC_API_KEY` o falla, se usa la plantilla.
- **Los Excel se procesan en el navegador**: no se suben a ningún servidor.
- **Nada sale sin aprobación humana**: las provisiones requieren un clic y los mails son borradores (no se envían).
- **Solo datos ficticios o anonimizados.** Nunca subas datos reales, claves ni archivos `.env`: el repo es público.

## Prueba de aceptación
Después de cualquier cambio en la lógica, cargá los archivos de ejemplo con corte **30/11/2026**. La app tiene que mostrar exactamente:

| Concepto | Valor esperado |
|---|---|
| OC procesadas | 77 (79 filas del seguimiento, 141 líneas de Finanzas) |
| Conciliado | 53 (68,8 %) |
| No encontrado en Finanzas | 9 (4 provisiones, 2 revisar impacto, 3 entregas futuras) |
| Diferencia de importe | 5 (incluye una de $0,50) |
| Diferencia de proveedor | 3 |
| Inconsistencia de imputación | 2 |
| Owner no informado | 1 |
| Múltiples proveedores | 1 |
| OC repetida | 2 |
| Datos insuficientes | 2 |
| OC solo en SAP | 2 |
| Provisiones propuestas | 4 OC por $10.791.618,79 |
| Trade excluido | 26 líneas, $95.853.797,58 |
| Institucional sumado | 14 líneas, $7.686.667,74 |

Al marcar OC-1064 como duplicado y OC-1065 como "Sumar", las dos pasan a Conciliado: 55 en total, 71,4 %.

## Cómo trabajar
- Para correrla en tu compu: `pnpm install` y después `pnpm dev`. Abrí http://localhost:3000.
- Cada push a `main` se publica solo en Vercel. Antes de empezar, hacé `git pull` para no pisar cambios de otra persona o de v0.
- Respondé y escribí siempre en castellano, pensando en un lector de Finanzas.
