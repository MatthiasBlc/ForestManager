// Accueil d'un groupe [D236] : widgets de l'espace, reglage a chacun ("Personnaliser
// l'accueil"), accueil de depart propose par l'OWNER. Hors ligne, la derniere version
// se lit et les reglages sont desactives avec la raison [D106].
import {
  MAX_HOME_SHORTCUTS,
  spaceHomeResponseSchema,
  type SpaceHomeLayout,
  type SpaceHomeResponse,
} from "@fm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useParams } from "react-router";

import { FormAlert } from "../../core/access/auth-layout.tsx";
import { CustomizeSheet } from "../../core/home/customize-sheet.tsx";
import { spaceHomeQuery } from "../../core/home/queries.ts";
import { WidgetList } from "../../core/home/widget-list.tsx";
import { spaceQuery } from "../../core/session/queries.ts";
import { errorMessage } from "../../i18n/index.ts";
import { api } from "../../lib/api.ts";
import { useWriteGuard } from "../../pwa/use-write-guard.ts";
import { Button } from "../../ui/button.tsx";
import { Skeleton } from "../../ui/display.tsx";
import { Sheet, SheetFooter } from "../../ui/sheet.tsx";
import { useToast } from "../../ui/use-toast.ts";
import { ShortcutsEditor } from "./shortcuts-editor.tsx";

/**
 * Confirmation de "Proposer a tout l'espace" : dit qui verra le changement. Quand un
 * depart existe, la meme feuille le retire (retour au defaut de l'application).
 */
function ProposeSheet({
  open,
  onClose,
  spaceId,
  spaceName,
  home,
}: {
  open: boolean;
  onClose: () => void;
  spaceId: string;
  spaceName: string;
  home: SpaceHomeResponse;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const guard = useWriteGuard();
  const propose = useMutation({
    mutationFn: async (layout: SpaceHomeResponse["layout"] | null) => {
      await api.put(`/spaces/${spaceId}/home/default`, { layout });
      await queryClient.invalidateQueries({ queryKey: spaceHomeQuery(spaceId).queryKey });
    },
    onSuccess: (_, layout) => {
      toast(layout ? "Accueil proposé à tout l'espace" : "Accueil proposé retiré", {
        tone: "success",
      });
      onClose();
    },
  });
  return (
    <Sheet open={open} onClose={onClose} title="Proposer à tout l'espace">
      <div className="fm-stack">
        <FormAlert message={propose.isError ? errorMessage(propose.error) : undefined} />
        <p className="m-0">
          {home.matchesStart
            ? `Ton accueil est déjà celui de départ de ${spaceName}.`
            : `Ton accueil devient celui de départ de ${spaceName}. Les membres qui n'ont rien changé le verront tout de suite ; les autres gardent le leur.`}
        </p>
        {home.proposed ? (
          <div>
            <Button
              variant="ghost"
              {...guard}
              disabled={propose.isPending || guard.disabled}
              onClick={() => propose.mutate(null)}
            >
              Retirer l'accueil proposé
            </Button>
          </div>
        ) : null}
        <SheetFooter>
          <Button onClick={onClose}>Annuler</Button>
          {home.matchesStart ? null : (
            <Button
              variant="primary"
              {...guard}
              disabled={propose.isPending || guard.disabled}
              onClick={() => propose.mutate(home.layout)}
            >
              Proposer
            </Button>
          )}
        </SheetFooter>
      </div>
    </Sheet>
  );
}

export function SpaceHomePage() {
  const { spaceId = "" } = useParams();
  const queryClient = useQueryClient();
  const space = useQuery(spaceQuery(spaceId));
  const home = useQuery(spaceHomeQuery(spaceId));
  const guard = useWriteGuard();
  const [sheet, setSheet] = useState<"customize" | "propose" | null>(null);

  const data = home.data;
  // Chaque changement enregistre le reglage entier et met l'accueil a jour.
  const saveLayout = async (layout: SpaceHomeLayout | null) => {
    const next = await api.put(`/spaces/${spaceId}/home`, { layout }, spaceHomeResponseSchema);
    queryClient.setQueryData(spaceHomeQuery(spaceId).queryKey, next);
  };
  // L'OWNER propose son accueil s'il differe du depart, ou retire un depart existant.
  const canPropose =
    space.data?.myRole === "OWNER" && data !== undefined && (!data.matchesStart || data.proposed);

  return (
    <div className="fm-stack mx-auto w-full max-w-5xl p-4">
      <h1 className="sr-only">Accueil de {space.data?.name ?? "l'espace"}</h1>
      {home.isPending ? <Skeleton kind="row" count={3} /> : null}
      {data ? (
        <>
          <WidgetList widgets={data.widgets} scope="space" spaceId={spaceId} />
          <div>
            <Button icon="settings" {...guard} onClick={() => setSheet("customize")}>
              Personnaliser l'accueil
            </Button>
          </div>
          <CustomizeSheet
            open={sheet === "customize"}
            onClose={() => setSheet(null)}
            home={data}
            chosen={data.layout.widgets}
            scope="space"
            onSave={(widgets) =>
              saveLayout(widgets ? { widgets, shortcuts: data.layout.shortcuts } : null)
            }
            editors={{
              "home.shortcuts": {
                hint: `${String(data.shortcuts.length)} sur ${String(MAX_HOME_SHORTCUTS)}`,
                editLabel: "Choisir les raccourcis",
                title: "Raccourcis",
                content: (
                  <ShortcutsEditor
                    spaceId={spaceId}
                    layout={data.layout}
                    shown={data.shortcuts}
                    choices={data.shortcutChoices}
                    onSave={(shortcuts) => saveLayout({ ...data.layout, shortcuts })}
                  />
                ),
              },
            }}
            actions={
              canPropose ? (
                <Button block onClick={() => setSheet("propose")}>
                  Proposer à tout l'espace
                </Button>
              ) : null
            }
          />
          <ProposeSheet
            open={sheet === "propose"}
            onClose={() => setSheet(null)}
            spaceId={spaceId}
            spaceName={space.data?.name ?? "l'espace"}
            home={data}
          />
        </>
      ) : null}
    </div>
  );
}
