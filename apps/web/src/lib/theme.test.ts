import { describe, expect, it } from 'vitest';
import { resolveTheme, type ThemePreference } from './theme';

describe('resolveTheme', () => {
  it.each([
    ['light', false, 'light'],
    ['light', true, 'light'],
    ['dark', false, 'dark'],
    ['dark', true, 'dark'],
    ['system', false, 'light'],
    ['system', true, 'dark'],
  ] as const)('resuelve %s con preferencia oscura=%s a %s', (preference, systemDark, expected) => {
    expect(resolveTheme(preference as ThemePreference, systemDark)).toBe(expected);
  });
});
