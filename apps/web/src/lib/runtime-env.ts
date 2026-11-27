type RuntimeGlobal = typeof globalThis & {
  process?: { env?: Record<string, string | undefined> };
};

export const runtimeEnv = (globalThis as RuntimeGlobal).process?.env ?? {};
