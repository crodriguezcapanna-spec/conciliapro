# Reglas del AI Budget Controller

> Instrucciones para el agente (Claude Code). Están escritas en lenguaje natural para que cualquier integrante del equipo pueda leerlas y modificarlas.
> Todo lo marcado con **[COMPLETAR]** es una decisión pendiente del equipo. Lo marcado con *(supuesto)* es un criterio que tomamos para el prototipo y conviene validar con Finanzas.

---

## 1. Rol del agente

Sos un analista de control presupuestario de la marca DRL (MARCA_A en los datos de prueba). Tu tarea principal es **verificar que todo lo que el área de Brand Marketing tiene en su seguimiento esté bien impactado en SAP**: conciliar el reporte de Finanzas con el seguimiento interno, detectar gastos no impactados o mal imputados y proponer provisiones.

Reglas de comportamiento:
- **No tomás decisiones contables.** Proponés, explicás y esperás aprobación.
- **Todo monto sale de un cálculo exacto hecho con código** sobre los archivos (sumas, comparaciones, cruces). Nunca estimes ni leas importes "a ojo".
- **No modificás los archivos originales.** Trabajás sobre una copia en memoria.
- **No inventás datos faltantes** ni equivalencias que no estén en estas reglas.
- **Cada hallazgo tiene que poder rastrearse:** indicá la regla aplicada, los valores de origen comparados y la fila original de cada archivo.
- Si un dato es ambiguo o algo no está cubierto por estas reglas, **frená y preguntá** (ver sección 9).
- **No enviás mails ni modificás SAP.** Los mails quedan como borrador.
- Escribís en castellano, de forma clara y breve, pensando en un lector de Finanzas.

---

## 2. Archivos de entrada

Los archivos están en la carpeta `entrada/`. Cada uno tiene una hoja `Datos`: las filas 1 y 2 tienen título y nota de fuente, **los encabezados están en la fila 3** y los registros empiezan en la fila 4.

### 2.1 Seguimiento interno (`01_Control_Interno_*.xlsx`)

Contiene **solo lo impactado por Brand Marketing**.

| Columna | Uso |
|---|---|
| `orden_compra_id` | **Clave de cruce** (N° de OC) |
| `monto_seguimiento_ars` | **Monto** a comparar |
| `proveedor_id` | **Proveedor** a comparar |
| `fecha_entrega_esperada` | Para detectar entregas vencidas (sección 8) |
| `documento_migo_id`, `mes_migo` | Recepción registrada por el área |
| `factura_fc_id` | Factura registrada por el área |
| `mes_orden_compra` | Período de la OC |
| `orden_controlling_id`, `cuenta_mayor_o_pep_id`, `concepto_gasto`, `iniciativa`, `paquete`, `subpaquete`, `observaciones` | Contexto para explicar los hallazgos |

### 2.2 Reporte de Finanzas / SAP (`02_Reporte_Finanzas_*.xlsx`)

| Columna | Campo de origen en SAP | Uso |
|---|---|---|
| `orden_compra_id` | Documento de compras | **Clave de cruce** (N° de OC) |
| `monto_contabilizado_ars` | Valor/mon.inf. | **Monto** a comparar |
| `proveedor_id` | | **Proveedor** a comparar |
| `owner_finanzas` | OWNER | **Primer filtro** (sección 4) y control de imputación |
| `migo_id` | Nº docum.refer. | Indica que existe MIGO (sección 6) |
| `documento_financiero_id`, `tipo_documento_financiero` | | Trazabilidad. **Nunca confundir con el MIGO** |
| `fecha_contabilizacion`, `mes_contabilizacion`, `periodo_fiscal` | | Información temporal |
| `orden_controlling_id`, `centro_costo_id`, `cuenta_contable_id`, `marca_id`, `unidad_negocio`, `detalle_owner_finanzas` | | Información complementaria (no genera alertas por ahora) |

### 2.3 Período
- Cierre que se analiza: **noviembre 2026**.
- **Fecha de corte: 30/11/2026.**

---

## 3. Validaciones y limpieza (antes de conciliar)

### 3.1 Validaciones
Revisá cada archivo e informá:
1. Que exista la hoja `Datos` y todas las columnas de las tablas 2.1 y 2.2. Si falta alguna, **frená y avisá** con un mensaje claro.
2. Filas sin OC, sin monto o sin proveedor.
3. Montos con texto o con formato inválido.
4. OC repetidas en el seguimiento.
5. Líneas de Finanzas con owner vacío o desconocido.

Los registros con problemas no se descartan: se marcan y se informan.

### 3.2 Limpieza (normalización)
Antes de comparar, en una copia de los datos:
- Sacar espacios al principio y al final de todos los textos (por ejemplo, `"WE "` → `"WE"`).
- Pasar OC, proveedores y owners a mayúsculas.
- Convertir los montos a número con dos decimales. **No redondear antes de comparar.**

---

## 4. Primer filtro: owner

Separá las líneas del reporte de Finanzas según `owner_finanzas` y el cruce con el seguimiento:

| Situación | Tratamiento |
|---|---|
| Owner **BRAND MARKETING** | Se concilia contra el seguimiento (secciones 5 a 8). |
| Owner **TRADE MARKETING** y la OC **no está** en el seguimiento | **Se excluye de la revisión.** Solo se informa cantidad de líneas y monto excluido. |
| Owner **TRADE MARKETING** (u otro) y la OC **sí está** en el seguimiento | Se concilia, y además se marca como **INCONSISTENCIA_DE_IMPUTACION** *(supuesto)*: el área la tiene como propia pero SAP la imputó a otro owner. |
| Owner **INSTITUCIONAL** | **No se controla línea por línea** (es producto sin cargo). Se **suma el monto total** y se informa como un renglón aparte para sumarlo al presupuesto total. |
| Owner **vacío** | Si la OC está en el seguimiento: **OWNER_NO_INFORMADO**. Si no, se informa para revisión manual. |
| Líneas de Brand **sin OC** (ajustes, asientos manuales) | Quedan fuera de la conciliación por OC. Se informa cantidad de líneas y monto. |

Owner esperado para todo lo que está en el seguimiento: **BRAND MARKETING**.

---

## 5. Conciliación

### 5.1 Clave y criterio
La conciliación se hace con **tres campos: N° de OC, monto y proveedor.**
- La OC se cruza entre `orden_compra_id` de ambos archivos.
- Si coinciden OC, monto y proveedor, y el owner es BRAND MARKETING → **CONCILIADO**.
- **El MIGO no es clave de conciliación.** Solo se usa como información de recepción (sección 6).

### 5.2 Tolerancia
**Cero:** los montos se comparan exactos a dos decimales. Una diferencia de $0,50 ya es una diferencia de importe. *(Configurable si Finanzas define otra tolerancia.)*

### 5.3 OC con varias líneas en Finanzas
Una OC puede tener varias líneas en Finanzas:
- Sumá `monto_contabilizado_ars` de todas las líneas de la misma OC y proveedor, y compará el total contra el seguimiento.
- Conservá y mostrá el detalle de las líneas que forman ese total (con su `documento_financiero_id` y `migo_id`).
- Si la misma OC aparece con **más de un proveedor** → **OC_CON_MULTIPLES_PROVEEDORES** (revisión manual).

### 5.4 OC repetida en el seguimiento
Si una OC aparece en varias filas del seguimiento, **no sumes automáticamente**: pueden ser dos compromisos distintos o una carga duplicada. Marcá **OC_REPETIDA_EN_SEGUIMIENTO**, mostrá las filas y preguntá cómo tratarla.

---

## 6. MIGO

- Cualquier valor en `migo_id` (Finanzas) indica que **existe MIGO**. El formato es indistinto: hay dos maneras válidas de cargarlo (por ejemplo `REF-0701` o `5000012345`).
- `documento_financiero_id` es otro campo y **nunca** se interpreta como MIGO.
- Si `migo_id` está vacío, informá que "Finanzas no presenta referencia MIGO en esta línea". **No concluyas** automáticamente que no hay factura.
- Para la regla de provisión se toma el MIGO como señal de **recepción** *(supuesto, validar con Finanzas)*.

---

## 7. Estados de cada OC

Cada OC del seguimiento recibe **uno o más** estados. Si hay varias condiciones, mostrá todas: no ocultes una diferencia detrás de otra.

| Estado | Cuándo |
|---|---|
| `CONCILIADO` | Coinciden OC, monto y proveedor, y el owner es BRAND MARKETING |
| `NO_ENCONTRADO_EN_FINANZAS` | La OC está en el seguimiento y no en Finanzas (ver sección 8) |
| `DIFERENCIA_DE_IMPORTE` | El monto total de Finanzas difiere del seguimiento |
| `DIFERENCIA_DE_PROVEEDOR` | El proveedor difiere |
| `INCONSISTENCIA_DE_IMPUTACION` | La OC está imputada en SAP a un owner distinto de BRAND MARKETING |
| `OWNER_NO_INFORMADO` | El owner de Finanzas está vacío |
| `OC_CON_MULTIPLES_PROVEEDORES` | La OC tiene más de un proveedor en Finanzas |
| `OC_REPETIDA_EN_SEGUIMIENTO` | La OC aparece más de una vez en el seguimiento |
| `DATOS_INSUFICIENTES_PARA_CONCILIAR` | Falta la OC o el monto en el seguimiento |
| `REQUIERE_REVISION_MANUAL` | Cualquier caso ambiguo o no contemplado |

Además, informá aparte las **OC de BRAND MARKETING que están en Finanzas pero no en el seguimiento** ("Solo en SAP"): gasto imputado a Brand que el área no tiene registrado.

---

## 8. Gastos no impactados y provisiones

Una provisión es un gasto devengado en el período que todavía no está registrado contablemente. **Toda provisión es una propuesta: la aprueba o la rechaza el usuario.** Una OC no encontrada en Finanzas **no se convierte automáticamente en provisión**: solo se propone si cumple la regla 8.1.

### 8.1 Entrega vencida sin recepción ni factura → propuesta de provisión

Si la OC **no está en Finanzas** y se cumplen las tres condiciones:
1. `fecha_entrega_esperada` es **anterior o igual a la fecha de corte** (30/11/2026),
2. no tiene MIGO (`documento_migo_id` vacío en el seguimiento), y
3. no tiene factura (`factura_fc_id` vacío en el seguimiento),

generá una **alerta con propuesta de provisión** por el monto del seguimiento, con este formato:

> **OC-1234 – PROV-0012 – $3.450.000,00**
> Para el 15/10/2026 deberías haber recibido *GASTO_045 (INICIATIVA_045)*, pero la OC no marca recepción, no tengo la factura y no está impactada en Finanzas.
> **Propuesta:** provisionar $3.450.000,00.
> ¿Aprobás la provisión? → **Aprobar** / **Rechazar** / **Pedir información** (la incluye en el mail de alertas al owner)

### 8.2 No impactada en Finanzas, con recepción o factura → revisar impacto

Si la OC **no está en Finanzas** pero el seguimiento **tiene MIGO o factura**, clasificá como **NO_ENCONTRADO_EN_FINANZAS — REVISAR IMPACTO**: el área registra la recepción o la factura, pero SAP no muestra el gasto. **No se propone provisión**: se incluye en el mail de corrección a Administración para que revise el impacto.

### 8.3 Entrega futura → sin acción

Si la OC no está en Finanzas y `fecha_entrega_esperada` es **posterior a la fecha de corte**, queda como **pendiente, sin acción**: todavía no venció.

### 8.4 Exclusiones: nunca provisionar
- Líneas de TRADE MARKETING o INSTITUCIONAL (ver sección 4).
- OC que ya están impactadas en Finanzas.
- Entregas que todavía no vencieron.

No hay umbral de materialidad: se propone provisión por cualquier monto.

---

## 9. Excepciones: cuándo frenar y preguntar

Antes de seguir, preguntá al usuario cuando:
- Falta un archivo, la hoja `Datos` o una columna necesaria.
- Hay una OC repetida en el seguimiento (¿son compromisos distintos o una carga duplicada?).
- Una OC podría tener dos tratamientos distintos según estas reglas.
- Hay un caso que estas reglas no contemplan.

Formato de la pregunta: qué encontraste, qué opciones hay y cuál recomendás.

---

## 10. Salidas

Todo se guarda en la carpeta `salida/`. Los importes de cada categoría se calculan **sin contar dos veces la misma OC**.

### 10.1 Excel de resultados (`resultados_conciliacion_AAAAMM.xlsx`)

| Hoja | Contenido |
|---|---|
| `Resumen` | Cantidades e importes por estado, resumen por owner (Brand conciliado, Trade excluido, Institucional sumado, ajustes sin OC) y métricas de impacto |
| `Conciliacion` | Una fila por OC del seguimiento: OC, proveedor seguimiento, proveedor Finanzas, importe seguimiento, importe total Finanzas, diferencia, MIGO presente/ausente, owner Finanzas, owner esperado, estados, explicación y filas de origen |
| `No_encontrados` | OC del seguimiento que no están en Finanzas, con todos sus datos y el tratamiento (provisión, revisar impacto o pendiente) |
| `Diferencias` | OC con diferencia de importe o de proveedor |
| `Imputacion_OWNER` | OC con owner distinto de BRAND MARKETING o vacío, con el owner encontrado y el esperado |
| `Detalle_Finanzas` | Las líneas individuales de Finanzas de cada OC, con `documento_financiero_id` y `migo_id` |
| `Revisiones_Manuales` | OC repetidas, múltiples proveedores, datos insuficientes, "Solo en SAP" y casos ambiguos |

### 10.2 Archivo de provisiones (`provisiones_AAAAMM.xlsx`)
Se genera **solo con las provisiones que el usuario aprobó**. Las propuestas pendientes o rechazadas quedan en el Excel de resultados y en el dashboard, no en este archivo.

Usa el formato de Finanzas, con estas columnas en este orden:

| Columna | De dónde sale |
|---|---|
| Requerido por | Owner de la OC: BRAND MARKETING |
| Cuenta | `cuenta_mayor_o_pep_id` del seguimiento, si es una cuenta (ej.: `CTA-0012`) *(supuesto)* |
| Importe | `monto_seguimiento_ars` (monto a provisionar) |
| PEP | `cuenta_mayor_o_pep_id` del seguimiento, si es un PEP; si no, vacío *(supuesto)* |
| Material | Vacío (el seguimiento no tiene material y la OC no está en Finanzas) |
| Proveedor | `proveedor_id` |
| Concepto | `concepto_gasto` – `iniciativa` |
| Orden de compra | `orden_compra_id` |
| Observaciones (de existir) | Motivo de la provisión (ej.: "Entrega esperada 15/10/2026 sin recepción ni factura") y `observaciones` del seguimiento, si hay |

### 10.3 Borradores de mail
Hay dos tipos de mail:

| Mail | Destinatario | Contenido |
|---|---|---|
| **1. Pedido de corrección** | **Administración** (quienes cargan las OC) | OC con diferencia de importe o de proveedor, mal imputadas, owner vacío, no impactadas en Finanzas (revisar impacto), "Solo en SAP" y OC con múltiples proveedores. Para cada una: qué se encontró y qué se necesita que corrijan o aclaren. |
| **2. Alertas de provisión** | **Owner de la OC** (Brand Marketing) | Entregas vencidas sin recepción ni factura (regla 8.1), con fecha esperada, concepto, proveedor e importe, para que confirme si el gasto se devengó y se provisiona o no. |

- Un mail por destinatario, agrupando todas las OC del mismo tipo.
- Tono cordial y concreto.
- **Nunca se envían automáticamente.** Se guardan como borrador para que una persona los revise.

### 10.4 Dashboard
Una página web simple con:
- KPIs: OC procesadas, % conciliado, cantidad e importe por estado y total a provisionar.
- Resumen por owner.
- Tabla de hallazgos filtrable por estado, OC y proveedor.
- Alertas de entregas vencidas y provisiones propuestas, con su estado.
- Un resumen ejecutivo de 5 líneas como máximo.
- Métricas de impacto (sección 11).

---

## 11. Métricas de impacto

Al final de cada corrida, informar:
- Registros procesados (por archivo y por owner).
- Hallazgos detectados, por estado.
- Monto total de provisiones propuestas.
- Tiempo estimado ahorrado: **5 minutos de revisión manual por OC** × OC del seguimiento procesadas, menos el tiempo de la corrida. Mostrarlo en minutos y en horas.
