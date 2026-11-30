// Vitest has no production worker; exercise policy logic without registering one.
export function registerSW(): () => Promise<void> {
  return async () => {};
}
