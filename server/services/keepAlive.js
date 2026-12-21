/**
 * Render Free Tier Daytime Keep-Alive Service
 * Sends a self-ping every 9 minutes ONLY during active store hours
 * (default: 9:00 AM – 11:00 PM IST) so the backend stays instant during
 * the day while staying well under Render's 750 free hours/month limit.
 *
 * Math: 14 hrs/day × 31 days ≈ 434 hrs/month (leaves ~316 hrs buffer).
 * Outside these hours, the website remains 100% accessible — Render simply
 * wakes the backend on demand when a visitor arrives.
 */

const getCurrentISTHour = () => {
  const formatter = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    hour12: false,
  });
  const hour = parseInt(formatter.format(new Date()), 10);
  return Number.isFinite(hour) ? hour % 24 : new Date().getHours();
};

function startKeepAlive() {
  // Allow turning keep-alive off completely via env var (e.g. on paid plans)
  if (String(process.env.KEEP_ALIVE_ENABLED || "true").toLowerCase() === "false") {
    console.log("[KEEP-ALIVE]: Disabled via KEEP_ALIVE_ENABLED=false");
    return;
  }

  const targetHost =
    process.env.RENDER_EXTERNAL_URL ||
    process.env.KEEP_ALIVE_URL ||
    "https://ethnique-api.onrender.com";

  // Skip in local development
  if (!targetHost || targetHost.includes("localhost") || targetHost.includes("127.0.0.1")) {
    return;
  }

  const startHour = Number.isFinite(Number(process.env.KEEP_ALIVE_START_HOUR))
    ? Number(process.env.KEEP_ALIVE_START_HOUR)
    : 9; // 9:00 AM IST
  const endHour = Number.isFinite(Number(process.env.KEEP_ALIVE_END_HOUR))
    ? Number(process.env.KEEP_ALIVE_END_HOUR)
    : 23; // 11:00 PM IST

  const pingUrl = targetHost.replace(/\/+$/, "") + "/health";
  const INTERVAL_MS = 9 * 60 * 1000; // 9 minutes (Render sleeps after 15 mins idle)

  console.log(
    `[KEEP-ALIVE]: Active for ${pingUrl} between ${startHour}:00 and ${endHour}:00 IST`
  );

  setInterval(async () => {
    try {
      const istHour = getCurrentISTHour();
      if (istHour < startHour || istHour >= endHour) {
        return; // Let Render sleep overnight to preserve free tier hours
      }

      if (typeof fetch === "function") {
        const res = await fetch(pingUrl, {
          headers: { "User-Agent": "Ethnique-KeepAlive-Worker/1.0" },
        });
        if (res.ok) {
          console.log(
            `[KEEP-ALIVE]: Self-ping success at ${new Date().toLocaleTimeString("en-IN", {
              timeZone: "Asia/Kolkata",
            })} IST`
          );
        }
      }
    } catch (err) {
      console.warn("[KEEP-ALIVE]: Self-ping notice:", err.message);
    }
  }, INTERVAL_MS);
}

module.exports = { startKeepAlive };
