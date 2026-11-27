export const faqCategories = [
  { id: 'general', title: 'General', description: 'NexoCredit y su alcance.' },
  { id: 'account', title: 'Cuenta y acceso', description: 'Registro, acceso y perfil.' },
  { id: 'credit', title: 'Créditos y cuotas', description: 'Modalidades y condiciones.' },
  { id: 'payments', title: 'Cobros y pagos', description: 'Obligaciones y pagos registrados.' },
  { id: 'portal', title: 'Portal del cliente', description: 'Consulta de la cuenta vinculada.' },
  { id: 'security', title: 'Seguridad y datos', description: 'Roles y separación por negocio.' },
  { id: 'reports', title: 'Reportes', description: 'Indicadores y exportaciones.' },
] as const;

export type FaqCategoryId = (typeof faqCategories)[number]['id'];

export interface FaqItem {
  id: string;
  category: FaqCategoryId;
  question: string;
  answer: string;
  keywords: string[];
}

export const faqItems: FaqItem[] = [
  {
    id: 'what-is-nexocredit', category: 'general', question: '¿Qué es NexoCredit?',
    answer: 'Es una plataforma para organizar clientes, ventas a crédito, obligaciones, cobros y reportes de un establecimiento. Gestiona crédito comercial; no es un banco ni entrega préstamos.',
    keywords: ['plataforma', 'crédito comercial', 'negocio', 'banco', 'préstamo'],
  },
  {
    id: 'designed-for', category: 'general', question: '¿Para qué negocios está diseñado?',
    answer: 'Para pequeños negocios peruanos que venden productos o servicios al crédito y quieren llevar un registro ordenado de sus clientes, condiciones, obligaciones y pagos.',
    keywords: ['pequeños negocios', 'Perú', 'comercio', 'ventas', 'productos', 'servicios'],
  },
  {
    id: 'loans', category: 'general', question: '¿NexoCredit otorga préstamos?',
    answer: 'No. NexoCredit ayuda al establecimiento a registrar y gestionar créditos comerciales acordados con sus clientes. No presta dinero ni actúa como entidad financiera.',
    keywords: ['préstamo', 'banco', 'financiera', 'entidad financiera', 'dinero'],
  },
  {
    id: 'mobile', category: 'general', question: '¿Puedo utilizarlo desde mi celular?',
    answer: 'Sí. La interfaz pública y los espacios de la plataforma se adaptan a pantallas pequeñas para consultar y gestionar la información desde un navegador móvil.',
    keywords: ['celular', 'móvil', 'tablet', 'responsive', 'navegador'],
  },
  {
    id: 'create-account', category: 'account', question: '¿Cómo puedo crear una cuenta?',
    answer: 'Usa “Crear cuenta” para registrarte con tu nombre, correo y contraseña. El registro crea tu identidad, pero no asigna permisos de administrador ni acceso a un establecimiento.',
    keywords: ['registro', 'registrarme', 'crear usuario', 'signup'],
  },
  {
    id: 'establishment-access', category: 'account', question: '¿Cómo obtengo acceso a un establecimiento?',
    answer: 'Si administras un negocio, el Super Admin debe vincular tu cuenta al establecimiento. Si eres cliente, solicita al negocio un código de un solo uso después de verificar tu identidad; el código vence en 24 horas.',
    keywords: ['acceso', 'vincular', 'administrador', 'código', 'membresía', 'tienda'],
  },
  {
    id: 'password-recovery', category: 'account', question: '¿Cómo recupero mi contraseña?',
    answer: 'La aplicación permite solicitar un enlace de recuperación y definir una nueva contraseña tras verificarlo. La recepción del correo depende de que el servicio de correo transaccional esté configurado en la instancia; si no llega, esa configuración puede estar pendiente.',
    keywords: ['contraseña', 'recuperar', 'olvidé', 'correo', 'enlace', 'password'],
  },
  {
    id: 'personal-info', category: 'account', question: '¿Puedo modificar mi información personal?',
    answer: 'Sí. En Mi Perfil puedes actualizar tu nombre y solicitar el cambio de correo. Para cambiar el correo, debes completar la confirmación que envía el proveedor de autenticación.',
    keywords: ['nombre', 'perfil', 'correo', 'email', 'datos personales'],
  },
  {
    id: 'profile-photo', category: 'account', question: '¿Puedo cambiar mi foto de perfil?',
    answer: 'Sí. Mi Perfil permite cargar una imagen JPG, PNG o WebP de hasta 5 MB. La foto se guarda en el espacio privado asociado a tu cuenta.',
    keywords: ['foto', 'imagen', 'avatar', 'perfil', 'JPG', 'PNG', 'WebP'],
  },
  {
    id: 'installment-sales', category: 'credit', question: '¿Puedo realizar ventas en cuotas?',
    answer: 'Sí. El Store Admin puede elegir una modalidad habilitada para el producto o servicio, seleccionar el número de cuotas permitido y revisar el cronograma antes de registrar la operación.',
    keywords: ['cuotas', 'venta', 'financiamiento', 'cronograma'],
  },
  {
    id: 'french-system', category: 'credit', question: '¿Qué es el sistema francés?',
    answer: 'Es el método de amortización disponible para las ventas en cuotas. El cronograma muestra por separado el capital, el interés, el importe de cada cuota y el saldo; la última cuota puede ajustarse por centavos para cerrar el saldo.',
    keywords: ['francés', 'amortización', 'cuota fija', 'capital', 'interés'],
  },
  {
    id: 'nominal-effective-rates', category: 'credit', question: '¿Qué diferencia existe entre una tasa nominal y efectiva?',
    answer: 'La tasa nominal se declara junto con una frecuencia de capitalización. La efectiva expresa el rendimiento o costo para un período determinado. NexoCredit muestra las tasas equivalentes en la vista previa según las condiciones ingresadas.',
    keywords: ['tasa nominal', 'tasa efectiva', 'intereses', 'capitalización', 'TEA', 'equivalencia'],
  },
  {
    id: 'grace-period', category: 'credit', question: '¿Cómo funcionan los períodos de gracia?',
    answer: 'En una venta en cuotas, el período inicial depende de la fecha de compra y del primer vencimiento asociado al corte. Durante la gracia no se programan pagos; el interés correspondiente se incorpora antes de formar el cronograma, según las condiciones registradas.',
    keywords: ['gracia', 'días', 'corte', 'vencimiento', 'interés', 'intereses'],
  },
  {
    id: 'credit-limits', category: 'credit', question: '¿Puedo establecer límites de crédito?',
    answer: 'Sí. El Store Admin registra un límite y las demás condiciones en la ficha del cliente. Antes de confirmar una venta, el servidor vuelve a comprobar el crédito disponible.',
    keywords: ['límite', 'crédito disponible', 'cliente', 'condiciones'],
  },
  {
    id: 'financing-modes', category: 'credit', question: '¿Qué modalidades de financiamiento existen?',
    answer: 'El catálogo puede habilitar ventas a fin de mes o en cuotas. Las opciones disponibles dependen de lo configurado para cada producto o servicio y de las condiciones del cliente.',
    keywords: ['fin de mes', 'un pago', 'cuotas', 'modalidad', 'catálogo'],
  },
  {
    id: 'record-payment', category: 'payments', question: '¿Cómo registro un cobro?',
    answer: 'El Store Admin selecciona al cliente, la fecha efectiva y una o más obligaciones completas. Antes de confirmar revisa el desglose por mora, interés compensatorio y capital. La plataforma registra el pago recibido.',
    keywords: ['cobro', 'pago', 'Store Admin', 'obligación', 'registrar'],
  },
  {
    id: 'due-obligation', category: 'payments', question: '¿Qué sucede cuando una obligación vence?',
    answer: 'La obligación pasa a mostrarse como vencida si queda pendiente después de su fecha de pago. La mora se calcula por los días de atraso y las condiciones registradas; el detalle muestra sus componentes.',
    keywords: ['vencimiento', 'vencida', 'atraso', 'mora', 'obligación'],
  },
  {
    id: 'moratory-interest', category: 'payments', question: '¿Cómo se calculan los intereses moratorios?',
    answer: 'El sistema considera la tasa moratoria acordada, el importe vencido y los días de atraso. El cálculo y su desglose aparecen en la vista de cobro. No uses una tasa o resultado distinto a lo pactado con el cliente.',
    keywords: ['interés moratorio', 'intereses', 'mora', 'tasa', 'atraso', 'días'],
  },
  {
    id: 'payment-history', category: 'payments', question: '¿Puedo consultar los pagos registrados?',
    answer: 'Sí. El Store Admin revisa los pagos de su establecimiento en Cobros y reportes; el cliente vinculado consulta sus propios pagos desde el portal y el estado de cuenta.',
    keywords: ['historial', 'pagos', 'cobros', 'estado de cuenta'],
  },
  {
    id: 'direct-processing', category: 'payments', question: '¿NexoCredit procesa pagos directamente?',
    answer: 'No. El pago se realiza por el canal acordado entre el negocio y el cliente. NexoCredit registra el importe recibido y su aplicación a las obligaciones; no mueve ni procesa dinero.',
    keywords: ['procesar pagos', 'transferencia', 'dinero', 'banco', 'pasarela'],
  },
  {
    id: 'customer-debts', category: 'portal', question: '¿Mis clientes pueden consultar sus deudas?',
    answer: 'Sí. Al vincular su cuenta autenticada a la ficha correcta, cada cliente consulta solo su propia información de compras, cuotas, pagos y estados de cuenta.',
    keywords: ['deudas', 'portal', 'cliente', 'consultar', 'cuotas'],
  },
  {
    id: 'link-customer', category: 'portal', question: '¿Cómo se vincula una cuenta de cliente?',
    answer: 'El cliente solicita el código al establecimiento. El personal verifica su identidad y comparte un código de un solo uso, válido por 24 horas; el cliente inicia sesión y reclama su ficha.',
    keywords: ['vincular', 'reclamar', 'código', 'un uso', 'identidad'],
  },
  {
    id: 'portal-information', category: 'portal', question: '¿Qué información puede consultar un cliente?',
    answer: 'Puede revisar sus compras, cronogramas y cuotas, pagos realizados, obligaciones y estados de cuenta vinculados. No puede modificar las tasas, límites ni otras condiciones pactadas.',
    keywords: ['compras', 'cuotas', 'pagos', 'estados de cuenta', 'condiciones'],
  },
  {
    id: 'account-statements', category: 'portal', question: '¿Puedo consultar mis estados de cuenta?',
    answer: 'Sí. El portal muestra los estados de cuenta guardados y sus movimientos. Puedes usar la opción de impresión del navegador para imprimir o guardar la vista como PDF.',
    keywords: ['estado de cuenta', 'imprimir', 'PDF', 'movimientos'],
  },
  {
    id: 'tenant-separation', category: 'security', question: '¿Cómo se separan los datos de los establecimientos?',
    answer: 'Las consultas y mutaciones de operación se limitan en servidor al establecimiento autorizado. Las políticas RLS de Supabase aplican una protección adicional; la interfaz no es el límite de seguridad.',
    keywords: ['separación', 'aislamiento', 'establecimiento', 'tenant', 'RLS', 'datos'],
  },
  {
    id: 'different-roles', category: 'security', question: '¿Todos los usuarios tienen los mismos permisos?',
    answer: 'No. Super Admin administra establecimientos y membresías; Store Admin gestiona la operación de espacios asignados; Customer consulta la ficha de cliente vinculada. El registro por sí solo no otorga esos permisos.',
    keywords: ['roles', 'permisos', 'Super Admin', 'Store Admin', 'Customer', 'acceso'],
  },
  {
    id: 'multiple-establishments', category: 'security', question: '¿Puedo administrar varios establecimientos?',
    answer: 'El Super Admin administra los establecimientos de la plataforma. Un Store Admin solo accede a los establecimientos donde tiene una membresía activa; cada espacio conserva sus propios datos.',
    keywords: ['varios establecimientos', 'multiestablecimiento', 'membresía', 'Super Admin'],
  },
  {
    id: 'export-reports', category: 'reports', question: '¿Puedo exportar mis reportes?',
    answer: 'Sí. El Store Admin puede descargar reportes CSV de ventas, clientes, cuentas, obligaciones vencidas, pagos, estados de cuenta, cronogramas y proyección de cobranzas.',
    keywords: ['exportar', 'CSV', 'descargar', 'reportes'],
  },
  {
    id: 'financial-indicators', category: 'reports', question: '¿Qué indicadores financieros puedo consultar?',
    answer: 'Los reportes presentan capital financiado, cobros registrados, cartera pendiente y vencida, obligaciones y rendimiento implícito cuando hay flujos suficientes. Los importes se mantienen agrupados por moneda.',
    keywords: ['indicadores', 'capital', 'cartera', 'cobros', 'TIR', 'moneda'],
  },
  {
    id: 'collections-projection', category: 'reports', question: '¿Puedo consultar proyecciones de cobranzas?',
    answer: 'Sí. El reporte organiza cobranzas reales, programadas y vencidas por fecha y moneda. La proyección representa obligaciones registradas y no garantiza que esos pagos se reciban.',
    keywords: ['proyección', 'cobranzas', 'programadas', 'vencidas', 'flujo'],
  },
];
