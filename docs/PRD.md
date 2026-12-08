# Product Requirements Document

## 1. Resumen

NexoCredit es una plataforma SaaS multi-tenant para que pequeños negocios peruanos registren ventas a crédito y administren cuentas corrientes. Los comerciantes operan uno o más establecimientos con información aislada. Los clientes consultan únicamente la información asociada a ellos.

Proyecto personal desarrollado por [Ismael Zamora](https://www.linkedin.com/in/ismael-zamora/). Idioma: español de Perú. Moneda predeterminada: PEN.

## 2. Problema y objetivos

El registro manual de fiados dificulta conocer saldos, fechas de pago y comportamiento de pago. NexoCredit busca hacer estas obligaciones trazables y consultables, y apoyar el cálculo consistente de créditos comerciales.

Objetivos:

1. Registrar ventas a crédito, obligaciones y pagos de manera persistente.
2. Gestionar clientes, productos y condiciones crediticias por establecimiento.
3. Generar cronogramas y estados de cuenta comprensibles.
4. Proteger datos mediante autorización y aislamiento entre establecimientos.
5. Implementar convenciones trazables y contrastar los casos sintéticos con referencias financieras independientes antes de afirmar su validación.

## 3. Alcance

### Incluido

- Autenticación con usuario y contraseña.
- Administración de establecimientos, comerciantes y clientes.
- Catálogo de productos y servicios, incluidos imágenes y datos descriptivos.
- Configuración de límites y condiciones de crédito.
- Ventas financiadas en un pago o en cuotas.
- Validación de crédito disponible y generación de cronogramas.
- Registro de pagos, cuentas corrientes y estados de cuenta.
- Consulta de compras, deudas, cronogramas e historial por el cliente.
- Reportes y dashboard financiero para el comerciante.
- Ayuda contextual y validación de formularios.

### Fuera de alcance

- Inventario y control de stock.
- Contabilidad tributaria y cálculo de impuestos a la renta o ventas.
- Procesamiento de pagos con pasarelas reales.

## 4. Roles y permisos previstos

| Rol | Capacidades |
| --- | --- |
| Superadministrador | Administrar establecimientos y sus administradores; supervisar la plataforma. |
| Comerciante | Administrar la operación de sus establecimientos: clientes, catálogo, crédito, ventas, cobros, cuentas y reportes. |
| Cliente | Consultar sus propias compras, obligaciones, cronogramas e historial de pagos. |

Los permisos efectivos deben aplicarse en servidor y base de datos, no solo en la interfaz. El vínculo entre una identidad de cliente y sus registros debe verificarse antes de exponer información.

## 5. Requerimientos funcionales

- **RF-01 Autenticación:** permitir inicio de sesión con usuario y contraseña mediante Supabase Auth.
- **RF-02 Establecimientos:** permitir al rol autorizado registrar, administrar y dar de baja establecimientos y administradores.
- **RF-03 Aislamiento:** restringir cada lectura y escritura al establecimiento autorizado; el cliente solo accede a sus propios registros.
- **RF-04 Clientes:** permitir altas, consultas, cambios y bajas según permisos y relaciones existentes.
- **RF-05 Catálogo:** registrar productos y servicios con imágenes, proveedor, marca, descripción, unidad de medida, precio al contado y precio a crédito.
- **RF-06 Condiciones:** configurar límites por cliente, plazo máximo, moneda, tasas y condiciones de corte y pago.
- **RF-07 Venta a crédito:** registrar compras financiadas en un pago o varias cuotas y validar crédito disponible antes de confirmar.
- **RF-08 Cronograma:** generar y persistir vencimientos según reglas financieras aprobadas.
- **RF-09 Cuenta corriente:** mostrar movimientos, obligaciones, pagos y saldo de forma trazable.
- **RF-10 Cobros:** registrar pagos y aplicar su importe según la prelación aprobada. No aceptar pagos parciales de la obligación exigible mientras esa regla permanezca vigente.
- **RF-11 Reportes:** mostrar al comerciante indicadores y reportes derivados de operaciones persistidas.
- **RF-12 Portal del cliente:** mostrar compras, deudas, vencimientos y pagos propios.
- **RF-13 Formularios:** ofrecer validación y ayuda contextual donde se soliciten condiciones de crédito o información financiera.
- **RF-14 Moneda y precisión:** manejar importes a dos decimales y tasas con al menos siete decimales, con aritmética decimal adecuada.

## 6. Requerimientos no funcionales

- **Seguridad:** autorización en servidor, mínimo privilegio, aislamiento multi-tenant, secretos fuera del cliente y políticas RLS probadas.
- **Integridad financiera:** operaciones persistentes, cálculos decimales reproducibles y reglas explícitas de redondeo antes de producción.
- **Accesibilidad:** navegación por teclado, etiquetas y estados comprensibles, contraste suficiente y componentes accesibles.
- **Responsive:** interfaz utilizable en móvil, tableta y escritorio.
- **Usabilidad:** español de Perú, importes presentados en la moneda configurada y errores con instrucciones accionables.
- **Mantenibilidad:** separación entre presentación, autorización, persistencia y cálculo financiero; dependencias justificadas.
- **Trazabilidad:** conservar evidencia de las operaciones financieras y sus relaciones, según política de retención aún por definir.

## 7. Historias de usuario y criterios de aceptación

### Comerciante: administrar un cliente

Como comerciante, quiero registrar un cliente para asociarle compras y condiciones de crédito.

- Solo usuarios autorizados pueden crear o modificar clientes del establecimiento.
- La interfaz valida campos obligatorios y muestra errores asociados a cada campo.
- Un usuario de otro establecimiento no puede consultar ni modificar ese cliente.

### Comerciante: configurar crédito

Como comerciante, quiero definir el límite y las condiciones de crédito de un cliente para controlar su exposición.

- Se registran límite, moneda, plazo y tasas configuradas.
- Se advierte si falta información necesaria para evaluar una venta.
- El sistema no confirma una venta que exceda el crédito disponible.
- El cálculo de disponibilidad usa obligaciones y pagos persistidos conforme a reglas aprobadas.

### Comerciante: registrar una venta financiada

Como comerciante, quiero financiar una venta para obtener su obligación y vencimientos consultables.

- Se puede elegir pago único o cuotas dentro de las condiciones permitidas.
- La venta y su cronograma quedan vinculados y persistidos de forma consistente.
- Se muestran importes, moneda, fechas y condiciones aplicadas antes de confirmar.
- Cálculos permanecen bloqueados hasta validar las convenciones financieras pendientes.

### Comerciante: registrar un cobro

Como comerciante, quiero registrar un pago para actualizar el saldo del cliente.

- El pago se asocia a una obligación y queda en el historial.
- Se aplica la prelación aprobada y el sistema explica el resultado.
- Se rechaza un pago parcial de la obligación exigible mientras dicha restricción esté vigente.
- La operación evita duplicidad ante reintentos y fallos de red.

### Cliente: consultar deuda

Como cliente, quiero consultar mis deudas y fechas de pago para organizar mis pagos.

- Solo se muestran datos vinculados a la identidad autenticada del cliente.
- Se presentan saldo, moneda, vencimientos e historial de manera legible.
- Un cliente no puede cambiar el identificador para consultar datos de otra persona.

### Superadministrador: administrar establecimientos

Como superadministrador, quiero gestionar establecimientos y administradores para supervisar la plataforma.

- Solo el rol superadministrador puede ejecutar estas acciones.
- Cada acción produce un resultado verificable y respeta relaciones y dependencias existentes.
- La baja no elimina silenciosamente operaciones financieras históricas; la política de baja y retención queda por definir.

## 8. Decisiones pendientes

- Definición de “usuario” para inicio de sesión: correo, teléfono u otro identificador.
- Si un comerciante puede pertenecer a varios establecimientos y cómo cambiar el contexto activo.
- Proceso de vinculación y verificación de clientes con una identidad autenticada.
- Convenciones específicas de implementación: hora exacta de corte, modalidad 30/360, momento de redondeo, alcance cuantitativo del límite y días de mora. Las interpretaciones actuales están centralizadas en `FINANCIAL_ENGINE.md` y aún requieren revisión financiera independiente.
- Política de baja lógica, retención y eliminación de datos.
- Indicadores exactos, exportaciones y requisitos de rendimiento.
