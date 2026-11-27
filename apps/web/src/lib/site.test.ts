import { describe, expect, it } from 'vitest';
import { siteConfig } from './site';

describe('configuración inicial', () => {
  it('expone la identidad y el estado de NexoCredit', () => {
    expect(siteConfig.name).toBe('NexoCredit');
    expect(siteConfig.tagline).toEqual([
      'Conectamos negocios.',
      'Impulsamos confianza.',
    ]);
    expect(siteConfig.setupStatus).toBe('Entorno de desarrollo listo.');
  });
});
