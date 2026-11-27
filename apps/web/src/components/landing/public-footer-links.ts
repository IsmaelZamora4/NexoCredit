export interface PublicFooterLink {
  label: string;
  href?: string;
  action?: 'cookie-preferences';
}

export interface PublicFooterGroup {
  title: string;
  links: PublicFooterLink[];
}

export const publicFooterGroups: PublicFooterGroup[] = [
  {
    title: 'Producto',
    links: [
      { label: 'Funcionalidades', href: '/funcionalidades' },
      { label: 'Cómo funciona', href: '/como-funciona' },
      { label: 'Gestión de créditos', href: '/funcionalidades#creditos' },
      { label: 'Portal del cliente', href: '/funcionalidades#portal-cliente' },
    ],
  },
  {
    title: 'Recursos',
    links: [
      { label: 'Preguntas frecuentes', href: '/faq' },
      { label: 'Centro de ayuda', href: '/ayuda' },
      { label: 'Sobre nosotros', href: '/nosotros' },
      { label: 'Iniciar sesión', href: '/login' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Términos y condiciones', href: '/terminos-y-condiciones' },
      { label: 'Política de privacidad', href: '/politica-de-privacidad' },
      { label: 'Política de cookies', href: '/politica-de-cookies' },
      { label: 'Preferencias de cookies', action: 'cookie-preferences' },
    ],
  },
];
