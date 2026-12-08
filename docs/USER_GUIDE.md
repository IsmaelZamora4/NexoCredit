# Guía breve de usuario

## Acceso

Inicia sesión en `/login`. La navegación y los datos dependen de tu rol activo. Si perteneces a más de un establecimiento, selecciona uno autorizado. Cerrar sesión desde el menú protege las rutas privadas.

## Super Admin

Desde `/app/admin` revisa conteos globales de establecimientos, administradores y clientes. Los indicadores son agregados; no muestran información personal. Administra tiendas y membresías en **Establecimientos**. Para una cuenta nueva, registra correo y genera el enlace Auth; la aplicación no confirma envío de correo. Entrega el enlace a la persona verificada por un canal privado. Para una cuenta existente, verifica identidad y vincula su UUID de Auth.

## Administración del establecimiento

- **Clientes:** registra identidad comercial, moneda y condiciones pactadas completas. No se crean ventas a partir de fichas históricas sin máximo, periodicidad o fechas; regularízalas usando el contrato acordado. No inventes tasas o días.
- **Catálogo:** registra productos o servicios, precios y modalidades habilitadas.
- **Ventas:** selecciona cliente, artículos y fin de mes o cuotas. Revisa la tasa equivalente, gracia, cronograma y límite antes de confirmar.
- **Cobros:** selecciona obligaciones completas. Revisa mora, interés compensatorio y capital; confirma el importe exacto.
- **Reportes:** filtra por fechas, moneda y cliente; exporta ventas, clientes, cuentas, vencimientos, cobros, estados de cuenta y cronogramas a CSV o imprime la vista.
- **Proyección:** en Reportes revisa cobros reales, cuotas futuras y saldos vencidos; desglose capital/interés/mora y acumulado por moneda. Exporta el filtro a CSV. No representa egresos ni flujo total del negocio.
- **TIR:** Reportes muestra TIR efectiva anual implícita por operación, calculada con capital financiado y el cronograma original. No la interpretes como utilidad neta ni rendimiento sobre costo real de mercadería.

## Portal del cliente

El personal entrega un enlace de activación Auth y un código de un solo uso después de verificar identidad fuera de NexoCredit. Activa la cuenta, establece contraseña y reclama el código desde `/app/customer/link`. El código expira a las 24 horas y se usa una vez. Luego puedes consultar condiciones, compras, cuotas, pagos y estado de cuenta. Puedes imprimir el estado o guardarlo como PDF. Las condiciones crediticias solo las modifica el establecimiento.

## Términos financieros

- La tasa nominal requiere frecuencia de capitalización; la efectiva requiere periodicidad. Revisa la tasa equivalente que muestra la simulación.
- La fecha de corte organiza el ciclo. Compras posteriores pasan al siguiente corte; la fecha de pago es el vencimiento.
- En cuotas, el interés de gracia se capitaliza antes del sistema francés. Las cuotas vencen al final de cada periodo.
- La mora se calcula por separado sobre el importe vencido. Los pagos se aplican en orden mora, interés compensatorio y capital.
- No se admiten pagos parciales de una obligación ni ventas por encima del crédito disponible.

Las fórmulas exactas y convenciones asumidas están en [`FINANCIAL_ENGINE.md`](FINANCIAL_ENGINE.md). Los dos casos numéricos son sintéticos y no constituyen una validación financiera independiente.
