// Sheet : feuille du bas sur mobile (glisser vers le bas pour fermer), dialogue
// centre a partir de 768px (CSS). Radix Dialog porte le role, le titre, le
// piege a focus, Echap et le retour du focus au declencheur.
import { Dialog } from "radix-ui";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";

import { IconButton } from "./button.tsx";

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Description lue par les lecteurs d'ecran (facultative). */
  description?: string;
  /** Grand ecran : fenetre plus large (grille de 7 jours, F-GENERER). */
  wide?: boolean;
  /** Vue secondaire de la meme feuille : bouton "Retour" avant le titre [D236]. */
  onBack?: () => void;
  children: ReactNode;
}

/**
 * Rend le focus a l'element qui a ouvert la feuille ; s'il a disparu (feuille
 * ouverte depuis la palette, ou par l'adresse), au contenu principal plutot
 * qu'a body : le clavier reprend dans la page.
 */
function returnFocus(opener: HTMLElement | null): void {
  if (opener?.isConnected && opener !== document.body) {
    opener.focus();
    return;
  }
  const main = document.querySelector("main");
  if (!main) return;
  if (!main.hasAttribute("tabindex")) main.tabIndex = -1;
  main.focus();
}

/** Distance de glissement (px) au-dela de laquelle la feuille se ferme. */
const CLOSE_DISTANCE = 110;

export function Sheet({ open, onClose, title, description, wide, onBack, children }: SheetProps) {
  const [dy, setDy] = useState(0);
  const start = useRef<number | null>(null);
  // Element actif a l'ouverture : il reprend le focus a la fermeture (feuille pilotee, sans Dialog.Trigger).
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (open && document.activeElement instanceof HTMLElement)
      opener.current = document.activeElement;
  }, [open]);

  const drag = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if ((e.target as HTMLElement).closest("button")) return;
      start.current = e.clientY;
      // Le pointeur peut deja etre perdu (doigt releve tres vite) : la capture
      // n'est qu'un confort, le glisser marche sans elle.
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // NotFoundError : rien a capturer
      }
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (start.current === null) return;
      setDy(Math.max(0, e.clientY - start.current));
    },
    onPointerUp: () => {
      if (start.current === null) return;
      start.current = null;
      if (dy > CLOSE_DISTANCE) onClose();
      setDy(0);
    },
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <div className="fm-layer fm-root">
          <Dialog.Overlay className="fm-overlay" />
          <Dialog.Content
            className={wide ? "fm-sheet fm-sheet-wide" : "fm-sheet"}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              returnFocus(opener.current);
            }}
            style={dy ? { transform: `translateY(${dy}px)`, transition: "none" } : undefined}
          >
            <div
              className="fm-sheet-grip"
              aria-hidden="true"
              {...drag}
              onPointerCancel={drag.onPointerUp}
            />
            <div
              className={onBack ? "fm-sheet-head fm-sheet-head-back" : "fm-sheet-head"}
              {...drag}
              onPointerCancel={drag.onPointerUp}
            >
              {onBack ? <IconButton icon="arrow-left" label="Retour" onClick={onBack} /> : null}
              <Dialog.Title asChild>
                <h2>{title}</h2>
              </Dialog.Title>
              <Dialog.Close asChild>
                <IconButton icon="x" label="Fermer" />
              </Dialog.Close>
            </div>
            <Dialog.Description className="fm-sr">{description ?? title}</Dialog.Description>
            <div className="fm-sheet-body">{children}</div>
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Pied de feuille passe en enfant, colle en bas du corps. */
export function SheetFooter({ children }: { children: ReactNode }) {
  return <div className="fm-sheet-foot fm-sheet-foot-slot">{children}</div>;
}
