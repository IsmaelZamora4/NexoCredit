# Motor financiero NexoCredit

## Alcance y fuentes

Este documento describe las convenciones implementadas por el motor y distingue cálculos definidos por el producto de decisiones específicas de implementación. Los materiales académicos de terceros no se distribuyen en esta copia pública.

El motor usa base financiera de 360 días y mes comercial de 30 días; convierte tasas nominales y efectivas de manera explícita; genera cronogramas franceses y periodos de gracia; calcula interés compensatorio y moratorio; evalúa cortes, límites de crédito y pagos completos; y aplica la prelación mora → interés compensatorio → capital. Los estados de cuenta ordenan las compras cronológicamente.

Algunas decisiones dependen de las condiciones del producto y no son convenciones universales, como la fórmula de conversión, la variante 30/360, la inclusión del día de corte, la base de mora y el redondeo final. Se documentan como decisiones de implementación y deben contrastarse con los términos pactados.

## Convenciones adoptadas

- **Unidad de tasa:** decimal, no porcentaje (`0.12` representa 12%). La periodicidad efectiva es `annual`, `monthly` o `daily`; la tasa nominal siempre se expresa anual y declara `m`, número de capitalizaciones por año. Se aceptan `1`, `2`, `4`, `12` o `360` en la periodicidad/frecuencia correspondiente. Los formularios existentes almacenan etiquetas de periodo; el motor rechaza valores que no reconoce.
- **Conversión nominal:** tasa efectiva anual equivalente `i_a = (1 + j/m)^m - 1`, donde `j` es tasa nominal anual y `m` frecuencia anual.
- **Conversión efectiva:** si se pacta tasa efectiva por periodo `i_p` con `p` periodos al año, `i_a = (1 + i_p)^p - 1`.
- **Equivalencia:** tasa efectiva de `q` periodos al año `i_q = (1 + i_a)^(1/q) - 1`. Para cuotas ordinarias mensuales `q=12`.
- **Devengo irregular:** para `d` días comerciales, `i_d = (1 + i_a)^(d/360) - 1`. Interés del tramo `I = P × i_d`. La tasa efectiva anual equivalente evita tratar como lineal una tasa efectiva.
- **30/360:** variante US/NASD con normalización de fin de febrero y días 31. La fecha calendario se interpreta en `America/Lima`; la fecha de corte no tiene hora en el modelo, así que el día de corte completo es inclusivo. Una compra posterior al día trasladado usa el siguiente corte. Días calendario y fechas vencidas se conservan en la base; solo el devengo usa 30/360.
- **Calendario mensual:** días 29–31 se limitan al último día del mes; si el día de pago cae antes de la fecha de corte, se usa el siguiente mes. Meses de amortización avanzan desde el primer vencimiento.
- **Gracia y cuotas:** se capitaliza una vez el interés efectivo de los días desde compra hasta el pago asociado al corte (`P_g = round(P × (1+i_a)^(g/360), 2)`). Después se calcula la cuota francesa con tasa efectiva mensual. La primera cuota vence el siguiente pago mensual. El ejemplo de 15-sep/corte 20/pago 26 produce gracia de 11 días y cuotas 26-oct, 26-nov y 26-dic.
- **Sistema francés:** `A = P_g × i_m / (1 - (1+i_m)^(-n))`. Con tasa cero, `A=P_g/n`.
- **Mora:** se calcula una sola vez sobre capital más interés compensatorio vencidos, a la tasa moratoria efectiva equivalente, sin capitalizar la propia mora. Inicio exclusivo: no hay mora en la fecha de vencimiento; fin inclusivo a la fecha efectiva de pago, por días 30/360.
- **Redondeo:** `ROUND_HALF_UP` a centavos en importes derivados que se persisten: líneas, gracia, interés y cuota de periodo. El saldo se conserva a dos decimales. La última cuota se ajusta al saldo restante más interés para cerrar en cero. Tasas internas usan Decimal de 40 dígitos; no se convierte a `float`.
- **Pago completo:** una operación puede liquidar una o más obligaciones, pero cada obligación seleccionada debe quedar cubierta íntegramente, sin faltante ni excedente. Se distribuye cada total primero a mora, luego interés compensatorio y finalmente capital.
- **Crédito disponible:** utilizado = suma de saldos de capital abiertos; el capital incluye interés de gracia ya capitalizado. Interés compensatorio y mora no consumen límite. El servidor ofrece prevalidación y la transacción PostgreSQL vuelve a comprobarla bajo bloqueo de la ficha del cliente.
- **Condiciones históricas:** se guarda snapshot de tasas, periodicidades, corte, vencimiento, regla aplicada y versión del motor en cada operación.

## Fórmulas de operación

### Venta a fin de mes

La fecha de compra se asigna al corte aplicable. Compras posteriores al corte se asignan al siguiente ciclo. Interés: `I_c = round(P × ((1+i_a)^(d/360)-1), 2)`. Total vencido: `P + I_c`.

### Venta en cuotas

Primero se calcula el interés de gracia total y se capitaliza en el saldo. Luego se calcula la cuota francesa vencida ordinaria con la tasa mensual equivalente. Cada periodo muestra saldo inicial, interés, amortización, cuota, saldo final y vencimiento. Se reconcilia la última cuota para que el saldo final sea `0.00`.

### Mora y pago

`M = round((capital vencido + interés compensatorio vencido) × ((1+i_{a,m})^(d/360)-1), 2)`. El total a liquidar es mora + interés compensatorio + capital. Se prohíbe un importe que no sea exactamente esa suma para las obligaciones elegidas.

## Ejemplos sintéticos reproducibles

Son casos de referencia elaborados para probar el motor; **no son ejercicios resueltos por el profesor**.

1. **Cuotas con gracia:** capital `PEN 1,000.00`, tasa efectiva anual 12%, gracia 11 días, 3 cuotas. `i_g=(1.12)^(11/360)-1`; `P_g=round(1,000×(1+i_g),2)=1,003.47`. `i_m=(1.12)^(1/12)-1=0.009488792934582974…`; cuota ordinaria redondeada `PEN 340.86`. Intereses/cierres: cuota 1 `9.52`, saldo `672.13`; cuota 2 `6.38`, saldo `337.65`; cuota final `3.20`, pago ajustado `340.85`, saldo `0.00`. Vencimientos 26-oct/26-nov/26-dic de 2026 cuando compra 15-sep, corte 20 y pago 26.
2. **Conversión nominal y mora:** 12% nominal anual capitalizable mensualmente produce `i_a=(1+0.12/12)^12-1=0.126825030131969720…`. Para un total vencido sintético `PEN 1,000.00`, tasa efectiva anual moratoria 36%, un día comercial: `i_1=(1.36)^(1/360)-1=0.000854489033885442…`; mora `PEN 0.85`. Pago sintético `PEN 1,018.85` liquida mora `0.85`, interés compensatorio `18.00`, capital `1,000.00`; `1,018.84` y `1,018.86` se rechazan.

## Implementación

- Python 3.12, FastAPI y Pydantic: `apps/api/app/financial.py`, `models.py`, `main.py`.
- Endpoints: `GET /health`; `POST /rates/convert`; `/sales/preview`; `/credit/month-end`; `/credit/installments`; `/obligations/moratory`; `/obligations/settle`; `/calendar/cutoff`.
- Astro SSR vuelve a cargar cliente, condiciones y precios al simular y confirmar; no acepta importes calculados por el navegador. El payload al motor no contiene PII del cliente.
- Pruebas en `apps/api/tests/test_financial.py` usan resultados esperados constantes derivados de las fórmulas arriba; casos incluyen tasas, gracia, fechas del enunciado, 30/360 febrero, cero, mora, prelación y pagos parciales/excedentes.
- `RULESET_VERSION` identifica la interpretación aplicada. Cambiar convención exige actualizar versión y pruebas.
- Las rutas FastAPI salvo `GET /health` requieren `x-internal-token`; Astro lee el secreto con `process.env` en runtime y lo envía solo en requests servidor-servidor. Si falta la configuración en el API, falla cerrado con 503; un token inválido recibe 401. El health check público expone solo estado y versión del motor.
- En despliegue Render gratuito la URL del API usa HTTPS público con el token compartido y timeout SSR de 65 segundos para el arranque en frío. Una red privada requiere un plan compatible; no se contrató.

## Limitaciones y pendientes

- El enunciado no trae ejercicios monetarios oficiales resueltos. Los dos juegos sintéticos están identificados como propios; se deben contrastar en clase antes de presentarlos como validación del curso.
- Hora exacta de corte, modalidad precisa de 30/360, regla académica de redondeo, definición de importe para el límite y regla de mora no aparecen en el Anexo A; están fijadas aquí como convenciones propias revisables.
- El propietario confirmó posteriormente 11/11 migraciones sincronizadas en `your Supabase project`; Fase 017.1 no volvió a conectarse. Las nueve suites/planes pgTAP siguen preparadas y no ejecutadas localmente.

## Trazabilidad de variables

| Grupo | Variable | Tipo/representación | Restricción o uso |
| --- | --- | --- | --- |
| Entrada | `credit_currency` | Código ISO de 3 letras | Una moneda por ficha; no se agregan monedas distintas |
| Entrada | `credit_limit` | decimal positivo, `numeric(14,2)` | Capital usado más nueva operación no excede límite |
| Entrada | `compensatory_rate`, `moratory_rate` | decimal no negativo, 9 decimales almacenados | `0.12` significa 12%; nunca `float` en cálculo |
| Entrada | `rate_type` | `nominal` / `effective` | Determina conversión requerida |
| Entrada | `rate_period`, `capitalization_frequency` | etiqueta acordada y periodos por año | Nominal requiere periodo anual y frecuencia válida; efectiva requiere periodicidad |
| Entrada | `max_installments` | entero 1–360 | Obligatorio incluso para habilitar venta en cuotas |
| Entrada | `cutoff_day`, `payment_day` | día 1–31 | Obligatorios; calendario Lima, día de corte inclusivo |
| Entrada | `purchase_at`, líneas, cantidad, precios | instante zonificado, decimal textual | Precios recargados del catálogo en servidor |
| Intermedia | `i_a`, `i_m`, `i_d` | `Decimal` | Tasa anual efectiva, mensual equivalente y tasa por días 30/360 |
| Intermedia | `grace_days`, `grace_interest`, `adjusted_principal` | entero y decimales | Capitaliza gracia total antes del cronograma |
| Intermedia | saldo inicial, interés, amortización, saldo final | `Decimal`, dinero a centavos | Cada periodo genera una obligación snapshot |
| Salida | `cutoff_date`, `due_date` | fecha `America/Lima` | Compra posterior al corte pasa al siguiente ciclo |
| Salida | obligación/cronograma | fecha, número, capital, interés, total y saldo | Montos persistidos a 2 decimales |
| Salida | liquidación | mora, interés, capital y total exacto | Cada obligación se cancela íntegramente |
| Salida | indicadores | decimales textuales y centavos `bigint` | Gráficas convierten a `number` solo al renderizar |

## Algoritmos reproducibles

Diagramas Mermaid editables para la entrega: [`flujo-venta-y-cronograma.mmd`](diagrams/flujo-venta-y-cronograma.mmd) y [`flujo-cobro.mmd`](diagrams/flujo-cobro.mmd). Fórmulas, variables y supuestos siguen definidos en esta fuente; los dibujos no introducen reglas adicionales.

### Venta en cuotas

```text
VALIDAR ficha activa, moneda, tasas, máximo, corte, pago y límite
RECARGAR precio y modalidad desde catálogo del establecimiento
calcular corte aplicable y primer vencimiento
calcular días comerciales entre compra y pago de corte
convertir tasa pactada a efectiva anual y equivalente mensual
calcular interés de gracia; capitalizar y redondear a dos decimales
calcular cuota francesa ordinaria sobre capital ajustado
PARA cada vencimiento:
    interés = redondear(saldo × tasa mensual, 2)
    amortización = cuota - interés
    en última cuota: ajustar saldo e interés restantes
    guardar principal, interés, total y saldo en centavos
RECHAZAR si cuota supera máximo, saldo excede límite o cronograma no concilia
persistir venta, líneas, snapshot y obligaciones en transacción idempotente
```

### Proyección de cobranzas

```text
LEER ventas, obligaciones, pagos y aplicaciones del establecimiento autorizado
AGRUPAR aplicaciones por fecha efectiva y moneda -> REAL
PARA cada obligación abierta:
    si vencimiento < hoy: clasificar VENCIDA y agregar mora calculada
    si no: clasificar PROGRAMADA en fecha de vencimiento
NO incluir obligación pagada en la proyección abierta
AGRUPAR y acumular por separado para cada moneda
EXCLUIR obligaciones vencidas sin fecha futura del acumulado real + programado
mostrar tabla y CSV con capital, compensatorio, mora y estado
```

### TIR efectiva anual implícita

Mejora complementaria, no fórmula prescrita. Desde la perspectiva del crédito, se adopta capital financiado `P` como salida inicial negativa en la fecha de compra y cobros originales `F_k = principal_k + interés_compensatorio_k` como entradas en sus vencimientos. Se resuelve:

`0 = -P + Σ [F_k / (1 + r)^(d_k / 360)]`

`d_k` usa 30/360. Python resuelve con `Decimal` por bisección acotada y entrega nueve decimales. Solo calcula con capital positivo y cobros positivos posteriores a compra. Esta TIR caracteriza el rendimiento del crédito modelado; no descuenta costo real de bienes, riesgo, gastos, inflación ni costo de fondos, y no equivale a utilidad neta.

## Convención de condiciones incompletas

Ficha nueva requiere moneda, límite, ambos tipos/valores/periodicidades de tasa, frecuencia si la tasa es nominal, máximo de cuotas, corte y pago. Navegador valida para orientar; Astro, FastAPI y PostgreSQL vuelven a validar. Fichas históricas no se completan automáticamente ni reciben valores financieros inventados. Se conservan incompletas y no habilitan ventas hasta que el comerciante ingrese las condiciones pactadas.

## Analítica y proyección

- Capital financiado: suma de `credit_principal` de ventas activas por moneda.
- Capital recuperado: suma de asignaciones `principal` de pagos persistidos.
- Interés compensatorio cobrado y mora cobrada: suma de asignaciones efectivamente recibidas.
- Interés proyectado: saldos `compensatory_balance` aún abiertos; no incluye interés cobrado.
- Cartera pendiente: saldos abiertos de capital e interés programado.
- Cartera vencida: saldos vencidos más mora al día actual, por moneda.
- TIR: tasa por cronograma; no se promedia ni se muestra como utilidad.
- Proyección: cobros históricos de aplicaciones pagadas; cuotas abiertas futuras programadas; deuda atrasada separada. El acumulado incluye real + programado por moneda y excluye vencidos porque no tienen fecha estimada de recuperación.
- No se modelan egresos del negocio, costo de mercadería, impuestos o conversión FX; no se presenta flujo empresarial completo ni utilidad neta.
