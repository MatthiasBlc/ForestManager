// Contrat des widgets d'accueil entre le socle et les modules [D193, D236].
import type { Context } from "../context.ts";

export interface WidgetSpace {
  id: string;
  name: string;
}

/** Accueil perso (tous ses espaces) ou accueil d'un espace groupe. */
export type HomeScope = "all" | "space";

export interface WidgetInput {
  userId: string;
  scope: HomeScope;
  /** Espaces de l'utilisateur ou le module est actif (jamais vide ; un seul pour `space`). */
  spaces: readonly WidgetSpace[];
}

export interface ApiWidget {
  /** Accueils ou le widget existe ; la valeur dit s'il y est choisi par defaut. */
  scopes: Readonly<Partial<Record<HomeScope, boolean>>>;
  /** Rang dans l'ordre par defaut et dans la feuille "Personnaliser". */
  order: number;
  /**
   * Fixe en tete, hors reglage (ni choisi, ni range, ni propose), comme "En attente"
   * [D193, D236] : toujours charge, absent quand `load` rend null.
   */
  pinned?: boolean;
  /** Donnees du widget ; null = rien a montrer (widget fixe seulement). */
  load: (ctx: Context, input: WidgetInput) => Promise<Record<string, unknown> | null>;
}

/**
 * Raccourci d'un accueil d'espace [D236] : action ou page, cle `<code>.<nom>` (`core.*`
 * pour le socle). Le web n'a que libelle, icone et lien, par cle ; l'API dit qui le voit.
 */
export interface ApiShortcut {
  kind: "action" | "page";
  /** Rang dans les choix, actions puis pages. */
  order: number;
  /** Permission du module qui le declare (role regle par l'espace compris), ou du socle. */
  permission: string;
  /** Autres modules a activer dans l'espace (Remplir la liste : Planning). */
  requires?: readonly string[];
}
