// Semaine ou l'on etait dans le planning d'un espace [D233] : gardee sur l'appareil
// 24 h apres le dernier changement (simple confort ; la deconnexion l'efface).
const PREFIX = "fm:planning:";
const TTL = 24 * 60 * 60 * 1000;

export function readWeekDay(spaceId: string, now = Date.now()): string | null {
  try {
    const raw = localStorage.getItem(PREFIX + spaceId);
    if (!raw) return null;
    const { day, at } = JSON.parse(raw) as { day?: unknown; at?: unknown };
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
    return typeof at === "number" && now - at < TTL ? day : null;
  } catch {
    return null;
  }
}

/** `null` : on est revenu a aujourd'hui, rien a garder. */
export function writeWeekDay(spaceId: string, day: string | null, now = Date.now()): void {
  try {
    if (day === null) localStorage.removeItem(PREFIX + spaceId);
    else localStorage.setItem(PREFIX + spaceId, JSON.stringify({ day, at: now }));
  } catch {
    // Stockage indisponible (navigation privee) : sans consequence.
  }
}
