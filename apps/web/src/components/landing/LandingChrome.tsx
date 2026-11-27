import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Menu, Pause, Play, X } from 'lucide-react';

const links = [
  ['Funcionalidades', '/funcionalidades'],
  ['Cómo funciona', '/como-funciona'],
  ['Preguntas frecuentes', '/faq'],
] as const;

export default function LandingChrome() {
  const [announcementVisible, setAnnouncementVisible] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [motionPaused, setMotionPaused] = useState(false);
  const [motionLabelVisible, setMotionLabelVisible] = useState(true);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => setMotionLabelVisible(false), 5000);
    return () => window.clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [menuOpen]);

  useEffect(() => {
    document.documentElement.dataset.motionPaused = String(motionPaused);
    return () => { delete document.documentElement.dataset.motionPaused; };
  }, [motionPaused]);

  return <>
    {announcementVisible && <div className="announcement">
      <span className="announcement-spark" aria-hidden="true">✳</span>
      <p>Una nueva forma de gestionar el crédito comercial</p>
      <button type="button" className="announcement-close" onClick={() => setAnnouncementVisible(false)} aria-label="Cerrar anuncio"><X size={15} /></button>
    </div>}
    <header className={`landing-header ${announcementVisible ? '' : 'announcement-dismissed'}`}>
      <a href="/" className="landing-brand" aria-label="NexoCredit, inicio">
        <img src="/brand/nexocredit-mark.svg" width="31" height="31" alt="" />
        <span>Nexo<span>Credit</span></span>
      </a>
      <nav id="landing-menu" className={`landing-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Navegación principal">
        <a href="/#inicio" onClick={() => setMenuOpen(false)}>Inicio</a>
        {links.map(([label, href]) => <a key={href} href={href} onClick={() => setMenuOpen(false)}>{label}</a>)}
        <div className="mobile-nav-actions">
          <a href="/login" onClick={() => setMenuOpen(false)}>Iniciar sesión</a>
          <a className="nav-cta" href="/register" onClick={() => setMenuOpen(false)}>Crear cuenta <ArrowUpRight size={15} /></a>
        </div>
      </nav>
      <div className="desktop-nav-actions">
        <a className="nav-login" href="/login">Iniciar sesión</a>
        <a className="nav-cta" href="/register">Crear cuenta <ArrowUpRight size={15} /></a>
      </div>
      <button ref={menuButtonRef} type="button" className="menu-toggle" aria-expanded={menuOpen} aria-controls="landing-menu" aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'} onClick={() => setMenuOpen(!menuOpen)}>
        {menuOpen ? <X size={20} /> : <Menu size={20} />}
      </button>
    </header>
    <button type="button" className={motionLabelVisible ? 'motion-toggle' : 'motion-toggle is-icon-only'} aria-label={motionPaused ? 'Reanudar luces' : 'Pausar luces'} aria-pressed={motionPaused} onClick={() => setMotionPaused(!motionPaused)}>
      {motionPaused ? <Play size={14} /> : <Pause size={14} />}
      <span aria-hidden="true">{motionPaused ? 'Reanudar luces' : 'Pausar luces'}</span>
    </button>
  </>;
}
