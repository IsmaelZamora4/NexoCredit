import { useEffect, useRef, useState, type MouseEvent, type SyntheticEvent } from 'react';
import { actions } from 'astro:actions';
import { Bell, CheckCheck, LoaderCircle } from 'lucide-react';
import { formatUnreadCount, presentNotification, type NotificationAudience, type NotificationRecord } from '@/lib/notifications';

interface Props {
  storeId: string | null;
  audience: NotificationAudience | null;
}

function formatNotificationDate(value: string): string {
  return new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/Lima',
  }).format(new Date(value));
}

export function NotificationCenter({ storeId, audience }: Props) {
  const centerRef = useRef<HTMLDetailsElement>(null);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const loadedStoreId = useRef<string | null | undefined>(undefined);
  const requestInFlight = useRef(false);
  const countRequestInFlight = useRef(false);
  const mounted = useRef(false);

  async function refreshUnreadCount() {
    if (countRequestInFlight.current) return;
    countRequestInFlight.current = true;
    try {
      const result = await actions.getUnreadNotificationCount({ store_id: storeId });
      if (mounted.current && !result.error) setUnreadCount(result.data.unreadCount);
    } catch {
      // El contador inicial no debe bloquear el resto de la interfaz.
    } finally {
      countRequestInFlight.current = false;
    }
  }

  useEffect(() => {
    mounted.current = true;
    void refreshUnreadCount();
    function refreshOnActivity() {
      if (document.visibilityState === 'visible') void refreshUnreadCount();
    }
    function refreshOnMutation() { void refreshUnreadCount(); }
    function closeOnOutsidePointer(event: PointerEvent) {
      const center = centerRef.current;
      const target = event.target;
      if (!center?.open || !(target instanceof Node) || center.contains(target)) return;
      center.open = false;
    }

    document.addEventListener('pointerdown', closeOnOutsidePointer);
    window.addEventListener('focus', refreshOnActivity);
    document.addEventListener('visibilitychange', refreshOnActivity);
    window.addEventListener('nexocredit:notifications-invalidated', refreshOnMutation);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
      window.removeEventListener('focus', refreshOnActivity);
      document.removeEventListener('visibilitychange', refreshOnActivity);
      window.removeEventListener('nexocredit:notifications-invalidated', refreshOnMutation);
      mounted.current = false;
    };
  }, [storeId]);

  async function loadNotifications(force = false) {
    if (requestInFlight.current || (!force && loadedStoreId.current === storeId)) return;
    requestInFlight.current = true;
    setLoading(true);
    setMessage('');
    try {
      const result = await actions.listNotifications({ store_id: storeId });
      if (!mounted.current) return;
      if (result.error) {
        setMessage(result.error.message);
        return;
      }
      loadedStoreId.current = storeId;
      setNotifications(result.data.notifications as NotificationRecord[]);
      setUnreadCount(result.data.unreadCount);
    } catch {
      if (mounted.current) setMessage('No se pudieron cargar las notificaciones. Inténtalo nuevamente.');
    } finally {
      requestInFlight.current = false;
      if (mounted.current) setLoading(false);
    }
  }

  async function markAllRead() {
    const result = await actions.markAllNotificationsRead({ store_id: storeId });
    if (!mounted.current) return;
    if (result.error) {
      setMessage(result.error.message);
      return;
    }
    const readAt = new Date().toISOString();
    setNotifications((current) => current.map((item) => ({ ...item, read_at: item.read_at ?? readAt })));
    setUnreadCount(0);
  }

  async function openNotification(event: MouseEvent<HTMLAnchorElement>, item: NotificationRecord) {
    event.preventDefault();
    const presentation = presentNotification(item, audience ?? item.recipient_role);
    if (!item.read_at) {
      const result = await actions.markNotificationRead({ id: item.id, store_id: storeId });
      if (mounted.current && !result.error) {
        setNotifications((current) => current.map((row) => row.id === item.id ? { ...row, read_at: new Date().toISOString() } : row));
        setUnreadCount((current) => Math.max(0, current - 1));
      }
    }
    window.location.assign(presentation.href);
  }

  function handleToggle(event: SyntheticEvent<HTMLDetailsElement>) {
    if (event.currentTarget.open) void loadNotifications();
  }

  return (
    <details ref={centerRef} className="notification-center" onToggle={handleToggle}>
      <summary className="header-icon-button notification-trigger" aria-label={`Notificaciones${unreadCount ? `, ${unreadCount} sin leer` : ''}`} title="Notificaciones">
        <Bell className={unreadCount > 0 ? 'notification-bell is-unread' : 'notification-bell'} size={20} aria-hidden="true" />
        {formatUnreadCount(unreadCount) && <span className="notification-count" aria-label={`${unreadCount} sin leer`}>{formatUnreadCount(unreadCount)}</span>}
      </summary>
      <section className="notification-popover" aria-label="Centro de notificaciones">
        <header className="notification-heading">
          <div><h2>Notificaciones</h2><p>{unreadCount ? `${unreadCount} sin leer` : 'Al día'}</p></div>
          <button type="button" onClick={markAllRead} disabled={unreadCount === 0 || loading} aria-label="Marcar todas como leídas" title="Marcar todas como leídas">
            <CheckCheck size={17} aria-hidden="true" />
          </button>
        </header>
        {message && <p className="notification-error" role="alert">{message}</p>}
        {loading
          ? <p className="notification-status" role="status"><LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> Cargando avisos…</p>
          : notifications.length
            ? <ul className="notification-list">
                {notifications.map((item) => {
                  const presentation = presentNotification(item, audience ?? item.recipient_role);
                  return (
                    <li key={item.id} className={item.read_at ? 'notification-item is-read' : 'notification-item is-unread'}>
                      <a href={presentation.href} onClick={(event) => void openNotification(event, item)}>
                        <span className="notification-copy"><strong>{presentation.title}</strong><span>{presentation.description}</span><time dateTime={item.created_at}>{formatNotificationDate(item.created_at)}</time></span>
                        {!item.read_at && <span className="notification-unread-dot" aria-label="Sin leer" />}
                      </a>
                    </li>
                  );
                })}
              </ul>
            : !message && <p className="notification-empty">No tienes avisos pendientes.</p>}
        <button className="notification-refresh" type="button" onClick={() => void loadNotifications(true)} disabled={loading}>
          {loading ? 'Actualizando…' : 'Actualizar avisos'}
        </button>
      </section>
    </details>
  );
}
