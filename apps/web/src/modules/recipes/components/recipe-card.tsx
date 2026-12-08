// RecipeCard du design system : photo (ou fond teinte), titre, portions et temps,
// badges d'etat, deux premiers tags. Toucher ou Entree ouvre la recette ; appui long, clic droit,
// touche Menu ou Maj+F10 ouvrent ses actions (F-ACTIONS), comme le bouton "..." en haut a
// droite de l'image, montre seulement avec une souris (bureau).
import { IconButton } from "../../../ui/button.tsx";
import { Badge, type Tone } from "../../../ui/display.tsx";
import type { IconName } from "../../../ui/icon.tsx";
import { useLongPress } from "../../../ui/use-long-press.ts";

export interface CardBadge {
  label: string;
  tone?: Tone;
  icon?: IconName;
}

export function RecipeCard({
  title,
  meta,
  image,
  badges = [],
  tags,
  onOpen,
  onActions,
}: {
  title: string;
  meta?: string;
  image?: string | null;
  badges?: readonly CardBadge[];
  /** Deux premiers tags, ordre des familles [D216] ("Pates · Hiver"). */
  tags?: readonly string[];
  onOpen: () => void;
  onActions?: () => void;
}) {
  const press = useLongPress(() => onActions?.());
  return (
    <article
      className="fm-rcard"
      tabIndex={0}
      aria-label={title}
      {...(onActions
        ? {
            ...press.handlers,
            onContextMenu: (event: { preventDefault: () => void }) => {
              event.preventDefault();
              onActions();
            },
          }
        : {})}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter") onOpen();
        else if (
          onActions &&
          (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10"))
        ) {
          event.preventDefault();
          onActions();
        }
      }}
    >
      <div
        className="fm-rcard-img"
        style={
          image
            ? undefined
            : { background: "linear-gradient(140deg, var(--accent-soft), var(--surface))" }
        }
      >
        {image ? <img src={image} alt="" /> : null}
        {onActions ? (
          <IconButton
            icon="more"
            label={`Actions de ${title}`}
            className="fm-rcard-more"
            // Ni ouverture de la recette ni appui long de la carte.
            onPointerDown={(event) => {
              event.stopPropagation();
            }}
            onClick={(event) => {
              event.stopPropagation();
              onActions();
            }}
            // Seulement les touches de la carte : Ctrl K doit atteindre le shell [D119].
            onKeyDown={(event) => {
              if (
                event.key === "Enter" ||
                event.key === "ContextMenu" ||
                (event.shiftKey && event.key === "F10")
              ) {
                event.stopPropagation();
              }
            }}
          />
        ) : null}
        {badges.length > 0 ? (
          <div className="fm-badges">
            {badges.map((badge) => (
              <Badge key={badge.label} tone={badge.tone} icon={badge.icon}>
                {badge.label}
              </Badge>
            ))}
          </div>
        ) : null}
      </div>
      <div className="fm-rcard-body">
        <b>{title}</b>
        {meta ? <small>{meta}</small> : null}
        {tags && tags.length > 0 ? (
          <small className="fm-rcard-tags">{tags.slice(0, 2).join(" · ")}</small>
        ) : null}
      </div>
    </article>
  );
}
