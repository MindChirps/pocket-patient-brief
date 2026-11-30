export function refusesOffline(
  hostname: string,
  framed: boolean,
  prod: boolean,
  off: boolean,
): boolean {
  const host = hostname.toLowerCase();
  const zones = ["lovable.app", "gpt-eng.com", "gptengineer.run"];
  const label = host.split(".")[0] || "";
  return (
    !prod ||
    framed ||
    off ||
    zones.some(
      (z) =>
        host.endsWith(`.${z}`) &&
        (/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(label) ||
          /^project--.+-dev$/.test(label)),
    ) ||
    ["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"].some(
      (z) => host === z || host.endsWith(`.${z}`),
    )
  );
}
export async function registerOffline(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  if (
    refusesOffline(
      window.location.hostname,
      window.self !== window.top,
      import.meta.env.PROD,
      new URLSearchParams(window.location.search).get("sw") === "off",
    )
  ) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.allSettled(
      registrations
        .filter((r) =>
          [r.active, r.waiting, r.installing].some(
            (w) => w && new URL(w.scriptURL).pathname === "/sw.js",
          ),
        )
        .map((r) => r.unregister()),
    );
    return;
  }
  const { registerSW } = await import("virtual:pwa-register");
  registerSW({
    immediate: true,
    onRegisteredSW: async (_url, registration) => {
      if (!registration || window.location.pathname.startsWith("/~oauth")) return;
      try {
        const cache = await caches.open(`workbox-runtime-${registration.scope}`);
        if (!(await cache.match(window.location.pathname)))
          await cache.add(window.location.pathname);
      } catch {
        /* May be offline already. */
      }
    },
  });
}
