export type HelpCategoryId =
  | 'primeros-pasos'
  | 'cuenta-perfil'
  | 'establecimientos'
  | 'clientes'
  | 'catalogo'
  | 'ventas-creditos'
  | 'cobros-cuentas'
  | 'reportes'
  | 'portal-cliente'
  | 'notificaciones';

export interface HelpCategory {
  id: HelpCategoryId;
  title: string;
  description: string;
}

export interface HelpStep {
  title: string;
  body: string;
}

export interface HelpNote {
  title: string;
  body: string;
  kind?: 'note' | 'warning';
}

export interface HelpArticle {
  slug: string;
  categoryId: HelpCategoryId;
  title: string;
  description: string;
  role: string;
  prerequisites: string[];
  steps: HelpStep[];
  keywords: string[];
  notes?: HelpNote[];
}

export const helpCategories: HelpCategory[] = [
  { id: 'primeros-pasos', title: 'Primeros pasos', description: 'Crea tu cuenta y conoce tu espacio de trabajo.' },
  { id: 'cuenta-perfil', title: 'Cuenta y perfil', description: 'Mantén tus datos personales y acceso al día.' },
  { id: 'establecimientos', title: 'Establecimientos', description: 'Configura negocios y administra sus accesos.' },
  { id: 'clientes', title: 'Clientes', description: 'Registra fichas y las condiciones acordadas.' },
  { id: 'catalogo', title: 'Catálogo', description: 'Organiza productos, servicios y modalidades.' },
  { id: 'ventas-creditos', title: 'Ventas y créditos', description: 'Registra operaciones y revisa cronogramas.' },
  { id: 'cobros-cuentas', title: 'Cobros y cuentas corrientes', description: 'Consulta obligaciones, cuentas y vencimientos.' },
  { id: 'reportes', title: 'Reportes', description: 'Interpreta indicadores y descarga información.' },
  { id: 'portal-cliente', title: 'Portal del cliente', description: 'Consulta compras, cuotas y estados de cuenta.' },
  { id: 'notificaciones', title: 'Notificaciones', description: 'Revisa avisos y administra su lectura.' },
];

export const helpArticles: HelpArticle[] = [
  {
    slug: 'crear-cuenta', categoryId: 'primeros-pasos', title: 'Cómo crear una cuenta',
    description: 'Regístrate para iniciar sesión en NexoCredit.', role: 'Público',
    prerequisites: ['Un correo electrónico al que puedas acceder.'],
    steps: [
      { title: 'Abre el registro', body: 'En la página pública, selecciona “Crear cuenta” o visita /register.' },
      { title: 'Completa tus datos', body: 'Ingresa nombre completo, correo y contraseña; vuelve a escribir la contraseña para confirmarla.' },
      { title: 'Envía el formulario', body: 'Revisa que el correo esté escrito correctamente y envía el registro. Sigue el estado que muestre la pantalla.' },
      { title: 'Inicia sesión', body: 'Cuando la cuenta esté lista para ingresar, abre /login y usa el correo y la contraseña registrados.' },
    ],
    keywords: ['primeros pasos', 'registro', 'registrarse', 'alta', 'crear usuario', 'sign up'],
    notes: [{ title: 'El registro no asigna permisos', body: 'Crear una cuenta no te convierte en Super Admin ni te da acceso a un establecimiento. Una persona autorizada debe asignar la membresía correspondiente.' }],
  },
  {
    slug: 'acceder-establecimiento', categoryId: 'primeros-pasos', title: 'Cómo acceder a un establecimiento',
    description: 'Entra al espacio de negocio asociado a tu cuenta.', role: 'Store Admin o Customer',
    prerequisites: ['Una cuenta activa y una membresía o ficha vinculada por el establecimiento.'],
    steps: [
      { title: 'Inicia sesión', body: 'Abre /login e ingresa tus credenciales.' },
      { title: 'Revisa tus espacios', body: 'Al continuar a /app, elige el establecimiento al que tienes acceso si tu cuenta pertenece a más de uno.' },
      { title: 'Abre el espacio asignado', body: 'El sistema te dirige a las herramientas que corresponden a tu rol en ese establecimiento.' },
      { title: 'Si no aparece el negocio', body: 'Solicita al personal del establecimiento que verifique tu identidad y revise tu asignación. Para vincular una cuenta de cliente se requiere el código de un solo uso.' },
    ],
    keywords: ['primeros pasos', 'ingreso', 'login', 'establecimiento', 'acceso', 'membresía'],
    notes: [{ title: 'El acceso depende del rol', body: 'Super Admin administra establecimientos; Store Admin gestiona las operaciones de un negocio; Customer consulta únicamente la ficha que le vincularon.' }],
  },
  {
    slug: 'comenzar-a-utilizar-nexocredit', categoryId: 'primeros-pasos', title: 'Cómo comenzar a utilizar NexoCredit',
    description: 'Identifica tu rol y el primer paso útil para tu espacio.', role: 'Todos los roles',
    prerequisites: ['Una cuenta con acceso al espacio correspondiente.'],
    steps: [
      { title: 'Identifica tu rol', body: 'Super Admin administra establecimientos y sus membresías. Store Admin gestiona clientes, catálogo, ventas, cobros y reportes del negocio asignado. Customer consulta su propia cuenta.' },
      { title: 'Confirma el contexto', body: 'Si tienes acceso a varios establecimientos, comprueba cuál está seleccionado antes de revisar o registrar información.' },
      { title: 'Sigue el recorrido de tu rol', body: 'Store Admin puede empezar revisando Clientes y Catálogo antes de preparar una venta. Customer puede abrir sus compras y condiciones desde su portal.' },
      { title: 'Revisa antes de confirmar', body: 'En una venta o cobro, lee la vista previa y confirma que las condiciones, importes y fechas correspondan a lo acordado.' },
    ],
    keywords: ['primeros pasos', 'iniciar', 'comenzar', 'empezar', 'primer uso'],
  },
  {
    slug: 'navegar-plataforma', categoryId: 'primeros-pasos', title: 'Cómo navegar por la plataforma',
    description: 'Ubica los módulos sin perder de vista tu rol activo.', role: 'Todos los roles',
    prerequisites: ['Haber iniciado sesión.'],
    steps: [
      { title: 'Usa el menú lateral', body: 'En el espacio privado, el menú reúne las secciones disponibles para tu rol. En móvil, abre el control del menú para verlas.' },
      { title: 'Super Admin', body: 'El espacio de administración incluye el resumen global y Establecimientos para gestionar tiendas y membresías.' },
      { title: 'Store Admin', body: 'El menú del negocio da acceso a Resumen, Ventas, Cuentas corrientes, Cobros, Reportes, Clientes y Catálogo.' },
      { title: 'Customer', body: 'El portal presenta el resumen propio y accesos a compras, cuotas, pagos y estado de cuenta.' },
    ],
    keywords: ['primeros pasos', 'menú', 'sidebar', 'navegación', 'módulos', 'secciones'],
  },
  {
    slug: 'actualizar-informacion-personal', categoryId: 'cuenta-perfil', title: 'Cómo actualizar tu información personal',
    description: 'Edita tu nombre y solicita un cambio de correo desde Mi Perfil.', role: 'Cuenta autenticada',
    prerequisites: ['Una sesión iniciada.'],
    steps: [
      { title: 'Abre Mi Perfil', body: 'Selecciona tu avatar en la parte inferior del menú lateral y luego “Mi Perfil”.' },
      { title: 'Actualiza el nombre', body: 'En “Datos personales”, edita “Nombre completo” y selecciona “Guardar nombre”.' },
      { title: 'Solicita cambiar el correo', body: 'En “Correo electrónico”, escribe el nuevo correo y selecciona “Cambiar correo”.' },
      { title: 'Completa la confirmación', body: 'Sigue las instrucciones de verificación que requiera la configuración de la cuenta y confirma que el perfil muestre el correo esperado.' },
    ],
    keywords: ['perfil', 'nombre', 'correo', 'email', 'datos personales', 'actualizar cuenta'],
    notes: [{ title: 'El correo puede requerir confirmación', body: 'La solicitud no equivale a un cambio verificado. El paso final depende de las instrucciones de Auth y de la entrega de correo configurada.' }],
  },
  {
    slug: 'cambiar-foto-perfil', categoryId: 'cuenta-perfil', title: 'Cómo cambiar tu foto de perfil',
    description: 'Previsualiza y guarda una imagen desde Mi Perfil.', role: 'Cuenta autenticada',
    prerequisites: ['Una sesión iniciada y una imagen JPG, PNG o WebP de hasta 5 MB.'],
    steps: [
      { title: 'Abre Mi Perfil', body: 'Selecciona tu avatar en la parte inferior del menú y entra en “Mi Perfil”.' },
      { title: 'Elige una imagen', body: 'En “Datos personales”, selecciona “Elegir foto” y busca el archivo en tu dispositivo. La vista previa aparece antes de guardar.' },
      { title: 'Guarda la foto', body: 'Comprueba el encuadre y selecciona “Guardar foto”. Espera el resultado y la actualización del perfil.' },
      { title: 'Quita una imagen si lo necesitas', body: 'Con una foto guardada, el control “Quitar foto” la elimina del perfil después de confirmar la acción.' },
    ],
    keywords: ['avatar', 'imagen', 'foto', 'JPG', 'PNG', 'WebP', 'subir perfil'],
    notes: [{ title: 'Formatos y tamaño', body: 'El formulario admite JPG, PNG y WebP, con un máximo de 5 MB por imagen.' }],
  },
  {
    slug: 'cambiar-contrasena', categoryId: 'cuenta-perfil', title: 'Cómo cambiar tu contraseña',
    description: 'Define una contraseña nueva desde la sesión de tu perfil.', role: 'Cuenta autenticada',
    prerequisites: ['Una sesión iniciada.'],
    steps: [
      { title: 'Abre Mi Perfil', body: 'Selecciona tu avatar en el menú lateral y entra en “Mi Perfil”.' },
      { title: 'Completa la sección Contraseña', body: 'Escribe la nueva contraseña y repítela en el campo de confirmación.' },
      { title: 'Guarda el cambio', body: 'Selecciona “Actualizar contraseña”. Si la validación termina bien, la pantalla confirma la actualización.' },
      { title: 'Usa la nueva contraseña', body: 'En tu siguiente inicio de sesión, ingresa la contraseña nueva. Si tienes problemas con la sesión, cierra e inicia sesión nuevamente.' },
    ],
    keywords: ['clave', 'password', 'seguridad', 'actualizar contraseña'],
    notes: [{ title: 'Requisito', body: 'La contraseña debe tener al menos 12 caracteres. El formulario solicita confirmarla.' }],
  },
  {
    slug: 'recuperar-acceso', categoryId: 'cuenta-perfil', title: 'Cómo solicitar la recuperación de acceso',
    description: 'Pide instrucciones para restablecer la contraseña de una cuenta.', role: 'Persona con una cuenta',
    prerequisites: ['El correo asociado a la cuenta.'],
    steps: [
      { title: 'Abre la recuperación', body: 'Desde /login, usa el enlace de recuperación o abre /forgot-password.' },
      { title: 'Solicita instrucciones', body: 'Escribe el correo asociado y selecciona “Enviar instrucciones”. La pantalla informa el resultado de la solicitud.' },
      { title: 'Usa el enlace válido', body: 'Si recibes el mensaje, sigue su enlace mientras esté vigente; te llevará al formulario para crear y confirmar una contraseña nueva.' },
      { title: 'Vuelve a iniciar sesión', body: 'Después de actualizarla, abre /login e ingresa con la nueva contraseña.' },
    ],
    keywords: ['olvidé contraseña', 'no puedo ingresar', 'reset', 'restablecer', 'recuperación', 'correo de acceso'],
    notes: [{ title: 'La entrega del correo depende de la configuración', body: 'El formulario de solicitud existe, pero recibir el mensaje requiere que el proveedor de correo y las URLs de Auth estén configurados. No se puede asumir que el correo se envió o llegó.' }],
  },
  {
    slug: 'registrar-establecimiento', categoryId: 'establecimientos', title: 'Cómo registrar un establecimiento',
    description: 'Crea el espacio de negocio que administrará NexoCredit.', role: 'Super Admin',
    prerequisites: ['Permiso Super Admin y datos confirmados del establecimiento.'],
    steps: [
      { title: 'Abre Establecimientos', body: 'Desde el espacio Super Admin, selecciona “Establecimientos” o visita /app/admin/stores.' },
      { title: 'Completa los datos', body: 'En el formulario del establecimiento, ingresa la información solicitada. Verifica los nombres y el identificador antes de guardar.' },
      { title: 'Crea el espacio', body: 'Selecciona “Crear establecimiento” y confirma que aparezca en la lista.' },
      { title: 'Continúa con accesos y configuración', body: 'Abre el establecimiento para asignar su administración. El Store Admin podrá completar clientes y catálogo con información acordada.' },
    ],
    keywords: ['tienda', 'negocio', 'store', 'crear establecimiento', 'registrar negocio'],
    notes: [{ title: 'Evita duplicados', body: 'Antes de crear, revisa la lista existente. El identificador comercial no se valida frente a SUNAT.' }],
  },
  {
    slug: 'asignar-administrador', categoryId: 'establecimientos', title: 'Cómo asignar un administrador',
    description: 'Vincula una cuenta de Store Admin a un establecimiento.', role: 'Super Admin',
    prerequisites: ['El establecimiento ya creado y la identidad del administrador verificada.'],
    steps: [
      { title: 'Abre el establecimiento', body: 'En /app/admin/stores, selecciona la ficha que corresponde al negocio.' },
      { title: 'Elige cómo vincular la cuenta', body: 'Si la persona ya tiene cuenta, usa el formulario para asignar un administrador registrado con su correo. Si aún no tiene cuenta, usa la opción para crearla y asignar la membresía.' },
      { title: 'Entrega el acceso con cuidado', body: 'Para una cuenta nueva, copia el enlace Auth generado y entrégalo solo a la persona verificada por un canal privado. Los enlaces de acceso se preparan en pantalla.' },
      { title: 'Confirma la asignación', body: 'Revisa la lista de Administradores y el estado de la membresía. Si corresponde, genera un nuevo enlace de acceso desde esa misma ficha.' },
    ],
    keywords: ['membresía', 'vincular admin', 'Store Admin', 'invitar', 'enlace de acceso', 'administrador'],
    notes: [{ title: 'No se envía correo desde este flujo', body: 'La aplicación genera el enlace para compartirlo manualmente. No publiques el enlace ni lo compartas antes de verificar a la persona.' }],
  },
  {
    slug: 'administrar-accesos', categoryId: 'establecimientos', title: 'Cómo administrar los accesos',
    description: 'Revisa el estado de las membresías de administración de un negocio.', role: 'Super Admin',
    prerequisites: ['El establecimiento y sus cuentas vinculadas aparecen en Establecimientos.'],
    steps: [
      { title: 'Abre la lista de establecimientos', body: 'Entra a /app/admin/stores y selecciona el negocio.' },
      { title: 'Revisa Administradores', body: 'Comprueba las cuentas vinculadas y su estado antes de cambiar permisos.' },
      { title: 'Desactiva o reactiva una membresía', body: 'Usa “Desactivar” o “Reactivar” junto a la cuenta. La desactivación solicita confirmación.' },
      { title: 'Prepara un acceso nuevo si hace falta', body: 'En una membresía activa, selecciona “Generar enlace de acceso”. Entrega el enlace de activación o recuperación directamente a la persona verificada.' },
    ],
    keywords: ['permisos', 'membresía', 'acceso', 'desactivar', 'reactivar', 'vinculación'],
    notes: [{ title: 'Acceso por establecimiento', body: 'Cambiar una membresía afecta el acceso de esa cuenta al negocio. Verifica identidad y establecimiento antes de actuar.' }],
  },
  {
    slug: 'registrar-cliente', categoryId: 'clientes', title: 'Cómo registrar tu primer cliente',
    description: 'Crea una ficha comercial antes de vender a crédito.', role: 'Store Admin',
    prerequisites: ['Un establecimiento seleccionado y los datos proporcionados por el cliente.'],
    steps: [
      { title: 'Abre Clientes', body: 'En el espacio del negocio, visita /app/store/customers y elige la opción para registrar una ficha.' },
      { title: 'Registra la identidad comercial', body: 'Completa nombres, tipo y número de documento. Añade correo, teléfono o dirección solo si corresponde.' },
      { title: 'Define moneda y condiciones', body: 'Registra moneda, límite y condiciones de crédito acordadas. Completa también máximo de cuotas y días de corte y pago cuando se utilizarán ventas a crédito.' },
      { title: 'Guarda y revisa', body: 'Selecciona “Registrar cliente”. Luego comprueba la ficha en la lista y corrige cualquier dato antes de usarla en una venta.' },
    ],
    keywords: ['nuevo cliente', 'ficha comercial', 'primer cliente', 'crear cliente'],
    notes: [{ title: 'Usa solo condiciones pactadas', body: 'No completes tasas, límite, cuotas o fechas por suposición. Los datos obligatorios deben corresponder al acuerdo con el negocio.' }],
  },
  {
    slug: 'configurar-condiciones-crediticias', categoryId: 'clientes', title: 'Cómo configurar condiciones crediticias',
    description: 'Registra con precisión los términos acordados con cada cliente.', role: 'Store Admin',
    prerequisites: ['Una ficha comercial y el acuerdo vigente con el cliente.'],
    steps: [
      { title: 'Abre la ficha comercial', body: 'En Clientes, elige “Ver ficha” para el cliente correspondiente o registra uno nuevo.' },
      { title: 'Completa límite y moneda', body: 'Registra la moneda de crédito y el límite acordado. NexoCredit no convierte ni mezcla saldos de monedas distintas.' },
      { title: 'Configura tasas y periodicidad', body: 'Elige si cada tasa compensatoria y moratoria es nominal o efectiva y registra su período. Para tasas nominales, completa la frecuencia de capitalización solicitada; para tasas efectivas, usa la periodicidad indicada.' },
      { title: 'Define el ciclo de cobro', body: 'Completa el máximo de cuotas y los días de corte y pago acordados. Guarda los cambios y revisa que la ficha muestre los valores correctos.' },
    ],
    keywords: ['tasa', 'nominal', 'efectiva', 'límite', 'periodicidad', 'corte', 'pago', 'cuotas'],
    notes: [{ title: 'No inventes parámetros', body: 'Si el acuerdo no define una tasa o fecha, consulta al responsable antes de guardar. La vista previa de venta muestra tasas equivalentes para revisión.' }],
  },
  {
    slug: 'modificar-informacion-cliente', categoryId: 'clientes', title: 'Cómo modificar la información de un cliente',
    description: 'Actualiza los datos de la ficha comercial del establecimiento.', role: 'Store Admin',
    prerequisites: ['Una ficha comercial existente y permiso en su establecimiento.'],
    steps: [
      { title: 'Busca el cliente', body: 'Abre Clientes y utiliza el buscador por nombre o documento si la lista es extensa.' },
      { title: 'Entra a la ficha', body: 'Selecciona “Ver ficha” en la fila del cliente.' },
      { title: 'Edita los datos necesarios', body: 'Actualiza solo la información que corresponda. Si cambian las condiciones, verifica el acuerdo antes de modificar tasas, límite, cuotas o ciclo.' },
      { title: 'Guarda y confirma', body: 'Selecciona “Guardar cambios” y revisa que la ficha muestre la información nueva.' },
    ],
    keywords: ['editar', 'actualizar cliente', 'ficha comercial', 'condiciones'],
    notes: [{ title: 'Conserva el historial', body: 'Los movimientos registrados guardan sus snapshots. Cambiar la ficha no debe usarse para alterar retroactivamente condiciones de operaciones existentes.' }],
  },
  {
    slug: 'dar-de-baja-cliente', categoryId: 'clientes', title: 'Cómo dar de baja un cliente',
    description: 'Cambia el estado de una ficha cuando ya no debe usarse para nuevas ventas.', role: 'Store Admin',
    prerequisites: ['Una ficha comercial existente.'],
    steps: [
      { title: 'Abre la ficha', body: 'En Clientes, localiza el registro y selecciona “Ver ficha”.' },
      { title: 'Cambia el estado', body: 'En el formulario de edición, cambia “Estado” de Activo a Inactivo.' },
      { title: 'Confirma la baja', body: 'Selecciona “Guardar cambios” y confirma el diálogo de desactivación cuando aparezca.' },
      { title: 'Verifica la lista', body: 'Usa el filtro de estado para mostrar Inactivos y comprueba que la ficha conserve su historial.' },
    ],
    keywords: ['desactivar cliente', 'inactivar', 'baja', 'inactivo', 'archivar cliente'],
    notes: [{ title: 'La ficha no se borra', body: 'La baja cambia el estado; no elimina ventas, cobros ni registros históricos asociados.' }],
  },
  {
    slug: 'registrar-productos-servicios', categoryId: 'catalogo', title: 'Cómo registrar productos y servicios',
    description: 'Añade artículos que podrán incluirse en operaciones del negocio.', role: 'Store Admin',
    prerequisites: ['Un establecimiento seleccionado y los nombres, unidades y precios confirmados.'],
    steps: [
      { title: 'Abre Catálogo', body: 'Visita /app/store/catalog desde el menú lateral.' },
      { title: 'Crea un artículo', body: 'Selecciona la opción para agregar un artículo y completa nombre, tipo y unidad de medida.' },
      { title: 'Ingresa sus precios', body: 'Registra el precio al contado y el precio al crédito según corresponda. Habilita las modalidades en las que el artículo puede venderse.' },
      { title: 'Guarda y verifica', body: 'Guarda el artículo y confirma que aparezca en la lista con el estado y modalidades esperadas.' },
    ],
    keywords: ['artículo', 'catálogo', 'producto', 'servicio', 'crear catálogo'],
    notes: [{ title: 'El catálogo no controla inventario', body: 'NexoCredit registra los datos comerciales del artículo, pero no administra existencias ni stock.' }],
  },
  {
    slug: 'configurar-precios-modalidades', categoryId: 'catalogo', title: 'Cómo configurar precios y modalidades de venta',
    description: 'Define los importes y tipos de financiamiento disponibles para un artículo.', role: 'Store Admin',
    prerequisites: ['Un artículo en Catálogo y precios autorizados por el negocio.'],
    steps: [
      { title: 'Abre la edición del artículo', body: 'En Catálogo, selecciona “Ver y editar” en la fila correspondiente.' },
      { title: 'Revisa ambos precios', body: 'Completa el precio al contado y el precio de lista al crédito. Comprueba moneda y decimales con la información aprobada.' },
      { title: 'Habilita modalidades', body: 'Marca si el artículo admite “Fin de mes” o “Cuotas”. Solo las modalidades habilitadas estarán disponibles al preparar una venta.' },
      { title: 'Guarda y comprueba', body: 'Selecciona “Guardar cambios” y revisa de nuevo la fila del catálogo.' },
    ],
    keywords: ['precio contado', 'precio crédito', 'fin de mes', 'cuotas', 'modalidad', 'actualizar precio'],
    notes: [{ title: 'Los precios se revisan al confirmar', body: 'La vista previa orienta la revisión; el servidor vuelve a consultar precios vigentes cuando se registra la operación.' }],
  },
  {
    slug: 'actualizar-o-dar-de-baja-articulo', categoryId: 'catalogo', title: 'Cómo actualizar o dar de baja un artículo',
    description: 'Edita la ficha del catálogo o desactiva un artículo que ya no se ofrece.', role: 'Store Admin',
    prerequisites: ['Un producto o servicio existente en el establecimiento.'],
    steps: [
      { title: 'Localiza el artículo', body: 'Abre Catálogo y busca la fila del producto o servicio.' },
      { title: 'Edita la ficha', body: 'Selecciona “Ver y editar” para cambiar nombre, unidad, precios o modalidades habilitadas.' },
      { title: 'Desactiva si dejó de ofrecerse', body: 'En “Estado”, selecciona Inactivo y guarda los cambios. Un artículo inactivo deja de ofrecerse en nuevas ventas.' },
      { title: 'Revisa el resultado', body: 'Confirma el estado en la lista. Las operaciones registradas conservan los datos con los que se hicieron.' },
    ],
    keywords: ['editar artículo', 'actualizar producto', 'desactivar catálogo', 'inactivar servicio'],
  },
  {
    slug: 'registrar-venta-credito', categoryId: 'ventas-creditos', title: 'Cómo registrar una venta a crédito',
    description: 'Prepara una venta, revisa la simulación y confirma solo cuando coincida con el acuerdo.', role: 'Store Admin',
    prerequisites: ['Cliente activo con condiciones completas y artículos activos para la modalidad elegida.'],
    steps: [
      { title: 'Abre una venta nueva', body: 'Visita /app/store/sales/new desde Ventas.' },
      { title: 'Elige el cliente y modalidad', body: 'Selecciona un cliente activo y “Pago al fin de mes” o “Cuotas mensuales”.' },
      { title: 'Añade artículos y cantidades', body: 'Ingresa cantidades positivas para los artículos disponibles. La pantalla indica la cantidad de decimales admitidos.' },
      { title: 'Simula y revisa', body: 'Selecciona “Simular venta”. Lee la tasa equivalente, capital, gracia, fechas e importes del cronograma antes de guardar.' },
      { title: 'Confirma o edita', body: 'Si los datos son correctos, selecciona “Confirmar y registrar”. Si necesitas cambiar algo, usa “Editar operación”; el servidor vuelve a validar precios, condiciones y autorización.' },
    ],
    keywords: ['venta', 'crédito', 'registrar venta', 'simular', 'confirmar operación'],
    notes: [{ title: 'NexoCredit no recibe dinero', body: 'La plataforma registra la obligación y el cronograma; no actúa como banco ni procesa transferencias o pagos.' }],
  },
  {
    slug: 'venta-en-cuotas', categoryId: 'ventas-creditos', title: 'Cómo realizar una venta en cuotas',
    description: 'Selecciona la modalidad en cuotas y revisa cada vencimiento.', role: 'Store Admin',
    prerequisites: ['Cliente activo con máximo de cuotas y condiciones pactadas; artículos habilitados para cuotas.'],
    steps: [
      { title: 'Prepara la operación', body: 'Abre /app/store/sales/new, selecciona cliente y artículos con cantidades positivas.' },
      { title: 'Elige Cuotas mensuales', body: 'En “Modalidad”, selecciona “Cuotas mensuales”. Ingresa un número de cuotas que no supere el máximo de la ficha.' },
      { title: 'Revisa la simulación', body: 'Selecciona “Simular venta”. Comprueba las tasas equivalentes, la gracia capitalizada y la tabla “Cronograma de amortización”.' },
      { title: 'Confirma con el acuerdo a la vista', body: 'Valida fechas e importes de todas las cuotas. Selecciona “Confirmar y registrar” solo si representan las condiciones acordadas.' },
    ],
    keywords: ['cuotas', 'financiamiento', 'sistema francés', 'cronograma', 'venta financiada'],
    notes: [{ title: 'Gracia y sistema francés', body: 'La gracia total se capitaliza antes del cálculo de cuotas. La vista previa muestra el cronograma que devuelve el motor; no reemplaces sus importes con cálculos manuales.' }],
  },
  {
    slug: 'venta-fin-mes', categoryId: 'ventas-creditos', title: 'Cómo realizar una venta con pago a fin de mes',
    description: 'Registra una obligación asociada al ciclo de corte y pago pactado.', role: 'Store Admin',
    prerequisites: ['Cliente activo con días de corte y pago; artículo habilitado para fin de mes.'],
    steps: [
      { title: 'Selecciona cliente y artículos', body: 'En /app/store/sales/new, elige un cliente activo y añade los artículos con cantidades correctas.' },
      { title: 'Elige la modalidad', body: 'En “Modalidad”, selecciona “Pago al fin de mes”.' },
      { title: 'Simula la operación', body: 'Selecciona “Simular venta” y revisa el total, la tasa equivalente, la fecha de corte y el vencimiento mostrados.' },
      { title: 'Registra la venta', body: 'Confirma que las fechas coincidan con el ciclo pactado y selecciona “Confirmar y registrar”.' },
    ],
    keywords: ['fin de mes', 'pago mensual', 'corte', 'vencimiento', 'una cuota'],
    notes: [{ title: 'Las compras posteriores al corte', body: 'Se incorporan al siguiente ciclo de acuerdo con las fechas de corte y pago de la ficha. Revisa siempre el vencimiento que presenta la simulación.' }],
  },
  {
    slug: 'interpretar-cronograma', categoryId: 'ventas-creditos', title: 'Cómo interpretar un cronograma de pagos',
    description: 'Lee vencimientos, capital, interés e importes de una operación.', role: 'Store Admin',
    prerequisites: ['Una venta simulada o registrada.'],
    steps: [
      { title: 'Ubica la tabla', body: 'Durante la simulación, busca “Cronograma de amortización”. En una operación registrada, abre su detalle desde Ventas.' },
      { title: 'Lee cada fila', body: 'Cada fila corresponde a una obligación e indica número de cuota, vencimiento, capital, interés y total.' },
      { title: 'Revisa el saldo', body: 'En el detalle de la operación puedes consultar el saldo y el estado de sus obligaciones. Contrasta las fechas con el acuerdo del cliente.' },
      { title: 'Explica el resultado', body: 'Usa los importes calculados por el motor. Si una condición no coincide, edita la operación antes de confirmarla o revisa la ficha del cliente.' },
    ],
    keywords: ['tabla de amortización', 'interés', 'capital', 'vencimiento', 'saldo', 'cuota'],
    notes: [{ title: 'No es un calendario de pagos recibidos', body: 'El cronograma muestra importes programados. Los cobros efectivos se registran por separado en Cobros.' }],
  },
  {
    slug: 'registrar-cobro', categoryId: 'cobros-cuentas', title: 'Cómo registrar un cobro',
    description: 'Liquida una o más obligaciones completas y registra el pago recibido.', role: 'Store Admin',
    prerequisites: ['Cliente con obligaciones exigibles y el importe recibido confirmado fuera de NexoCredit.'],
    steps: [
      { title: 'Abre Cobros', body: 'Visita /app/store/payments desde el menú del establecimiento.' },
      { title: 'Selecciona cliente y fecha', body: 'Elige el cliente y la “Fecha efectiva del pago”. La mora se calcula hasta esa fecha.' },
      { title: 'Selecciona obligaciones completas', body: 'Marca las obligaciones que cancela el pago. No se admiten pagos parciales de una obligación.' },
      { title: 'Calcula la liquidación', body: 'Selecciona “Calcular liquidación”. Revisa mora, interés compensatorio, capital y total.' },
      { title: 'Confirma el registro', body: 'Compara el total exacto con el pago recibido. Selecciona “Confirmar cobro completo” para guardar el movimiento.' },
    ],
    keywords: ['pago', 'cobro recibido', 'liquidación', 'registrar pago', 'cancelar obligación'],
    notes: [{ title: 'La plataforma solo registra', body: 'NexoCredit no procesa el dinero. Confirma únicamente pagos que el negocio ya recibió y cuyo importe coincide con la liquidación.' }],
  },
  {
    slug: 'consultar-cuenta-corriente', categoryId: 'cobros-cuentas', title: 'Cómo consultar una cuenta corriente',
    description: 'Revisa límite, crédito utilizado, disponibilidad y obligaciones del establecimiento.', role: 'Store Admin',
    prerequisites: ['Un establecimiento seleccionado.'],
    steps: [
      { title: 'Abre Cuentas corrientes', body: 'Entra a /app/store/accounts desde el menú lateral.' },
      { title: 'Encuentra al cliente', body: 'En la tabla, revisa su límite, crédito utilizado, disponible, pendientes y obligaciones vencidas.' },
      { title: 'Consulta las obligaciones', body: 'Más abajo, revisa vencimiento, modalidad, capital, interés y estado. Las tablas pueden desplazarse horizontalmente en pantallas pequeñas.' },
      { title: 'Abre un corte si existe', body: 'En “Cortes de cuenta”, selecciona “Ver estado” para abrir el snapshot correspondiente.' },
    ],
    keywords: ['saldo', 'disponible', 'límite de crédito', 'obligaciones', 'cuenta corriente'],
    notes: [{ title: 'Monedas separadas', body: 'Los importes se presentan en la moneda de cada cliente; no se convierten ni suman entre monedas.' }],
  },
  {
    slug: 'consultar-cortes-cuenta', categoryId: 'cobros-cuentas', title: 'Cómo consultar los cortes de cuenta',
    description: 'Genera y abre el estado de cuenta de un cliente.', role: 'Store Admin',
    prerequisites: ['Un cliente activo del establecimiento.'],
    steps: [
      { title: 'Abre Cuentas corrientes', body: 'Visita /app/store/accounts.' },
      { title: 'Genera un estado', body: 'En “Generar estado de cuenta”, selecciona un cliente y la acción para generar el corte que muestra el formulario.' },
      { title: 'Revisa el snapshot', body: 'Busca el corte en la tabla “Cortes de cuenta” y comprueba fecha de corte, fecha de pago y totales separados.' },
      { title: 'Abre el detalle', body: 'Selecciona “Ver estado” para consultar compras cronológicas y obligaciones del corte.' },
    ],
    keywords: ['estado de cuenta', 'corte', 'snapshot', 'compras', 'vencimiento'],
    notes: [{ title: 'El primer snapshot se conserva', body: 'La generación es idempotente para cliente y fecha: volver a solicitar el mismo corte conserva el snapshot inicial.' }],
  },
  {
    slug: 'interpretar-intereses-moratorios', categoryId: 'cobros-cuentas', title: 'Cómo interpretar los intereses moratorios',
    description: 'Distingue el interés por financiamiento de la mora por atraso.', role: 'Store Admin o Customer',
    prerequisites: ['Una obligación con fecha de vencimiento y sus condiciones pactadas.'],
    steps: [
      { title: 'Revisa el vencimiento', body: 'Compara la fecha de pago pactada con la fecha efectiva usada para la consulta o liquidación.' },
      { title: 'Separa conceptos', body: 'El interés compensatorio corresponde al financiamiento según el cronograma; la mora se calcula por separado sobre el importe vencido conforme a las condiciones registradas.' },
      { title: 'Consulta el desglose', body: 'En Cobros, “Calcular liquidación” presenta días de mora, mora, interés compensatorio, capital y total por obligación.' },
      { title: 'Sigue el orden de aplicación', body: 'Al liquidar una obligación, el detalle aplica primero mora, luego interés compensatorio y finalmente capital.' },
    ],
    keywords: ['mora', 'atraso', 'días vencidos', 'interés compensatorio', 'prelación'],
    notes: [{ title: 'No reemplaces el cálculo', body: 'Las convenciones y tasas provienen de las condiciones pactadas y del motor financiero. Consulta el desglose mostrado; no estimes una tasa nueva.' }],
  },
  {
    slug: 'resumen-financiero', categoryId: 'reportes', title: 'Cómo interpretar el resumen financiero',
    description: 'Diferencia ventas, cobros y cartera al revisar el reporte.', role: 'Store Admin',
    prerequisites: ['Un establecimiento y una moneda con información disponible.'],
    steps: [
      { title: 'Abre Reportes', body: 'Entra a /app/store/reports.' },
      { title: 'Aplica filtros', body: 'Define el período, moneda y cliente que quieres revisar; selecciona “Aplicar filtros”.' },
      { title: 'Lee cada indicador', body: '“Ventas · capital” resume capital financiado; “Cobros recibidos” contiene importes registrados; “Cartera pendiente” incluye capital e interés programado; “Cartera vencida” refleja obligaciones fuera de fecha.' },
      { title: 'Compara por moneda', body: 'Revisa cada bloque en su propia moneda. La proyección y los indicadores no convierten ni suman monedas distintas.' },
    ],
    keywords: ['indicadores', 'ventas', 'cobros', 'cartera', 'dashboard', 'resumen financiero'],
    notes: [{ title: 'No equivale a utilidad', body: 'El resumen de cartera no mide utilidad neta ni incluye costos reales de mercadería. Los cobros representan importes efectivamente registrados.' }],
  },
  {
    slug: 'proyecciones-cobranzas', categoryId: 'reportes', title: 'Cómo consultar las proyecciones de cobranzas',
    description: 'Lee cobros recibidos, cuotas futuras y saldos vencidos por moneda.', role: 'Store Admin',
    prerequisites: ['Datos de operaciones y obligaciones en el establecimiento.'],
    steps: [
      { title: 'Abre Reportes', body: 'Visita /app/store/reports y configura los filtros de fecha, moneda o cliente.' },
      { title: 'Ubica Proyección de cobranzas', body: 'La vista separa cobros reales, cuotas abiertas programadas y saldos vencidos, con desglose de capital, interés y mora.' },
      { title: 'Interpreta el acumulado', body: 'El acumulado combina cobros reales y obligaciones futuras programadas por moneda. No incluye como cobro futuro una obligación vencida que no tenga fecha futura de cobro.' },
      { title: 'Exporta el filtro si lo necesitas', body: 'Usa la opción CSV de la proyección para descargar el conjunto filtrado.' },
    ],
    keywords: ['flujo', 'proyección', 'cobranzas futuras', 'cuotas programadas', 'vencidas'],
    notes: [{ title: 'No es el flujo total del negocio', body: 'La proyección no representa egresos ni el flujo de caja empresarial completo.' }],
  },
  {
    slug: 'exportar-reportes-csv', categoryId: 'reportes', title: 'Cómo exportar reportes CSV',
    description: 'Descarga los datos de un tipo de reporte con los filtros elegidos.', role: 'Store Admin',
    prerequisites: ['Acceso a Reportes y, para estado individual, un cliente seleccionado.'],
    steps: [
      { title: 'Selecciona filtros', body: 'En /app/store/reports, elige fechas, moneda o cliente y presiona “Aplicar filtros”.' },
      { title: 'Elige el conjunto', body: 'Selecciona el enlace CSV de Ventas, Clientes, Cuentas corrientes, Obligaciones vencidas, Cobros, Estado de cuenta individual, Cronogramas o Proyección de cobranzas.' },
      { title: 'Selecciona un cliente cuando se requiera', body: 'Para descargar un estado de cuenta individual, filtra un cliente antes de abrir ese enlace.' },
      { title: 'Guarda el archivo', body: 'El navegador descargará un archivo CSV con el filtro aplicado. Al compartirlo, verifica que el destinatario esté autorizado para ver esos datos.' },
    ],
    keywords: ['exportar', 'descargar', 'CSV', 'Excel', 'reportes'],
    notes: [{ title: 'Datos del establecimiento', body: 'Los reportes pueden contener información financiera o de clientes. Compártelos únicamente por canales autorizados.' }],
  },
  {
    slug: 'vincular-cuenta-cliente', categoryId: 'portal-cliente', title: 'Cómo vincular una cuenta de cliente',
    description: 'Reclama de forma segura la ficha que preparó el establecimiento.', role: 'Store Admin y Customer',
    prerequisites: ['El Store Admin verifica la identidad fuera de la aplicación; el Customer cuenta con una sesión activa.'],
    steps: [
      { title: 'Prepara el acceso desde la ficha', body: 'El Store Admin abre Clientes, entra a la ficha y usa “Generar código de vinculación” si aún no está vinculada.' },
      { title: 'Entrega el código en privado', body: 'Después de verificar la identidad por separado, comparte el código directamente con esa persona. El código es de un solo uso y vence en 24 horas.' },
      { title: 'Inicia sesión como cliente', body: 'La persona debe registrarse o iniciar sesión con su propia cuenta. Crear una cuenta no reclama automáticamente la ficha.' },
      { title: 'Reclama la ficha', body: 'Abre /app/customer/link, ingresa el código completo y selecciona “Vincular cuenta”. Al terminar, se abre el portal del cliente.' },
    ],
    keywords: ['portal cliente', 'vínculo', 'código de un solo uso', 'claim', 'reclamar ficha', 'token'],
    notes: [{ title: 'El código es sensible', body: 'No lo publiques ni lo incluyas en capturas. Si vence o ya se utilizó, el establecimiento puede generar uno nuevo.' }],
  },
  {
    slug: 'consultar-compras-cuotas', categoryId: 'portal-cliente', title: 'Cómo consultar compras y cuotas',
    description: 'Revisa tus movimientos de crédito y vencimientos desde el portal.', role: 'Customer',
    prerequisites: ['Cuenta iniciada y vinculada a una ficha comercial.'],
    steps: [
      { title: 'Abre tu portal', body: 'Inicia sesión y entra a /app/customer. Si aparece “Vincula tu cuenta”, solicita el código al establecimiento.' },
      { title: 'Consulta compras', body: 'Usa “Mis compras” para revisar las operaciones registradas y abre una compra para ver su detalle.' },
      { title: 'Consulta cuotas', body: 'Abre “Mis cuotas” o el acceso de cuotas del menú para revisar vencimientos y estados.' },
      { title: 'Revisa las condiciones', body: 'La sección de tu línea de crédito muestra las condiciones pactadas por el establecimiento. Para corregirlas, coordina directamente con su personal.' },
    ],
    keywords: ['mis compras', 'cuotas', 'vencimientos', 'portal de cliente'],
    notes: [{ title: 'Solo ves tu ficha vinculada', body: 'El portal se limita a la cuenta del cliente asociada. No permite cambiar condiciones crediticias.' }],
  },
  {
    slug: 'consultar-pagos-estados-cuenta', categoryId: 'portal-cliente', title: 'Cómo consultar pagos y estados de cuenta',
    description: 'Revisa pagos registrados e imprime el estado de cuenta de tu ficha.', role: 'Customer',
    prerequisites: ['Cuenta iniciada y vinculada a un cliente.'],
    steps: [
      { title: 'Abre Mis pagos', body: 'Desde /app/customer, selecciona “Mis pagos” para consultar los importes registrados y sus detalles.' },
      { title: 'Abre Estado de cuenta', body: 'Selecciona “Estado de cuenta” para consultar compras, obligaciones y movimientos de tu ficha.' },
      { title: 'Consulta o imprime', body: 'Usa la opción de impresión del estado de cuenta y, desde el navegador, imprime o guarda como PDF.' },
      { title: 'Aclara diferencias con el establecimiento', body: 'NexoCredit muestra los movimientos registrados por el negocio. Si un pago no aparece, confirma primero con su personal que haya sido registrado.' },
    ],
    keywords: ['pagos', 'movimientos', 'estado de cuenta', 'PDF', 'imprimir'],
  },
  {
    slug: 'usar-centro-notificaciones', categoryId: 'notificaciones', title: 'Cómo utilizar el centro de notificaciones',
    description: 'Abre la bandeja, revisa avisos y navega a la información relacionada.', role: 'Cuenta autenticada',
    prerequisites: ['Una sesión iniciada.'],
    steps: [
      { title: 'Abre la campana', body: 'Selecciona el icono de Notificaciones en la cabecera del espacio privado.' },
      { title: 'Lee la bandeja', body: 'El contador muestra los avisos no leídos disponibles para tu cuenta y rol.' },
      { title: 'Abre un aviso', body: 'Selecciona el aviso para ir al módulo relacionado. El elemento se marca como leído al abrirlo.' },
      { title: 'Actualiza si hace falta', body: 'Usa “Actualizar avisos” para volver a cargar la lista cuando esperes un aviso nuevo.' },
    ],
    keywords: ['campana', 'bandeja', 'avisos', 'nuevos', 'leer notificaciones'],
    notes: [{ title: 'Los avisos dependen del rol', body: 'La lista respeta el acceso de la cuenta y del establecimiento. Algunos recordatorios se resuelven cuando cambia el estado de la obligación.' }],
  },
  {
    slug: 'administrar-notificaciones-no-leidas', categoryId: 'notificaciones', title: 'Cómo administrar notificaciones no leídas',
    description: 'Marca avisos como leídos y actualiza el contador de la campana.', role: 'Cuenta autenticada',
    prerequisites: ['Una sesión iniciada y avisos disponibles.'],
    steps: [
      { title: 'Abre Notificaciones', body: 'Selecciona la campana en la cabecera para desplegar el centro.' },
      { title: 'Marca una notificación', body: 'Abre el aviso que quieres revisar. Al navegar a su destino, se actualiza como leído.' },
      { title: 'Marca todas como leídas', body: 'Selecciona el control “Marcar todas como leídas” en la parte superior de la bandeja.' },
      { title: 'Comprueba el contador', body: 'El número de no leídas se actualiza después de completar la acción. Si el aviso permanece activo, la lista puede seguir mostrándolo como leído.' },
    ],
    keywords: ['marcar leído', 'marcar todas', 'contador', 'notificaciones no leídas'],
  },
];

export const helpFeaturedSlugs = [
  'registrar-cliente',
  'venta-en-cuotas',
  'registrar-cobro',
  'vincular-cuenta-cliente',
  'resumen-financiero',
] as const;

export function getHelpArticle(slug: string): HelpArticle | undefined {
  return helpArticles.find((article) => article.slug === slug);
}

export function getHelpCategory(id: HelpCategoryId): HelpCategory {
  return helpCategories.find((category) => category.id === id)!;
}

export function getHelpCategoryCount(id: HelpCategoryId): number {
  return helpArticles.filter((article) => article.categoryId === id).length;
}

export function getHelpReadingMinutes(article: HelpArticle): number {
  const words = [article.description, ...article.prerequisites, ...article.steps.map((step) => `${step.title} ${step.body}`), ...(article.notes ?? []).map((note) => `${note.title} ${note.body}`)]
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 190));
}

export function getHelpSearchText(article: HelpArticle): string {
  const category = getHelpCategory(article.categoryId);
  return [article.title, article.description, category.title, category.description, article.role, ...article.prerequisites,
    ...article.steps.flatMap((step) => [step.title, step.body]), ...(article.notes ?? []).flatMap((note) => [note.title, note.body]), ...article.keywords]
    .join(' ');
}

export function getRelatedHelpArticles(article: HelpArticle, limit = 3): HelpArticle[] {
  return helpArticles.filter((candidate) => candidate.slug !== article.slug && candidate.categoryId === article.categoryId).slice(0, limit);
}

export const helpCategoryCounts = Object.fromEntries(
  helpCategories.map((category) => [category.id, getHelpCategoryCount(category.id)]),
) as Record<HelpCategoryId, number>;
