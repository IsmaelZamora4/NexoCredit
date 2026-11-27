import { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';

export default function AuthMotionToggle() {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.motionPaused = String(paused);
    return () => { delete document.documentElement.dataset.motionPaused; };
  }, [paused]);

  return (
    <button
      type="button"
      className="auth-motion-toggle"
      aria-pressed={paused}
      onClick={() => setPaused((value) => !value)}
    >
      {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
      <span>{paused ? 'Reanudar luces' : 'Pausar luces'}</span>
    </button>
  );
}
