// Aide des gestes du planning : affichee jusqu'a ce qu'on la masque, sur cet appareil
// [D240]. La deconnexion efface ce choix, comme le reste ("fm:").
const KEY = "fm:planning-help";

export function isHelpHidden(): boolean {
  try {
    return localStorage.getItem(KEY) === "hidden";
  } catch {
    return false;
  }
}

export function hideHelp(): void {
  try {
    localStorage.setItem(KEY, "hidden");
  } catch {
    // Stockage indisponible (navigation privee) : masquee pour cette visite seulement.
  }
}
