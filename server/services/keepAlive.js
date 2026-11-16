/**
 * Render Free Tier Auto Keep-Alive Service
 * Automatically sends a self-ping to the public Render URL every 9 minutes.
 * This prevents Render from putting the free tier backend into sleep / spin-down mode.
 */

function startKeepAlive() {
  const targetHost =
    process.env.RENDER_EXTERNAL_URL ||
    process.env.KEEP_ALIVE_URL ||
    "https://ethnique-api.onrender.com";

  // Skip in local development
  if (!targetHost || targetHost.includes("localhost") || targetHost.includes("127.0.0.1")) {
    return;
  }

  const pingUrl = targetHost.replace(/\/+$/, "") + "/health";
  const INTERVAL_MS = 9 * 60 * 1000; // 9 minutes (Render sleeps at 15 mins)

  console.log(`[KEEP-ALIVE]: Registered 9-minute auto-ping service for ${pingUrl}`);

  setInterval(async () => {
    try {
      if (typeof fetch === "function") {
        const res = await fetch(pingUrl, {
          headers: { "User-Agent": "Ethnique-KeepAlive-Worker/1.0" },
        });
        if (res.ok) {
          console.log(`[KEEP-ALIVE]: Self-ping success at ${new Date().toLocaleTimeString("en-IN")} IST`);
        }
      }
    } catch (err) {
      console.warn(`[KEEP-ALIVE]: Self-ping notice:`, err.message);
    }
  }, INTERVAL_MS);
}

module.exports = { startKeepAlive };

