// Droit d'edition donne a une personne dans E-MEMBRES [D235] : ligne sous le nom,
// "Laisser modifier mes recettes" (feuille de confirmation) et "Ne plus laisser
// modifier mes recettes" (immediat, Annuler dans le toast). Hors ligne, desactives (D106).
import type { Member, SpaceDetail } from "@fm/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import type { MemberExtension } from "../../app/registry.ts";
import { FormAlert } from "../../core/access/auth-layout.tsx";
import { errorMessage } from "../../i18n/index.ts";
import { api } from "../../lib/api.ts";
import { useOnline } from "../../pwa/use-online.ts";
import { Button } from "../../ui/button.tsx";
import { Sheet, SheetFooter } from "../../ui/sheet.tsx";
import { useToast } from "../../ui/use-toast.ts";
import { editorsQuery } from "./queries.ts";

const GRANT = "recipes.editors.grant";
const REVOKE = "recipes.editors.revoke";

export function useRecipeMemberActions(space: SpaceDetail, selfId: string): MemberExtension | null {
  const active = space.kind === "GROUP" && space.modules.some((m) => m.code === "recipes");
  const queryClient = useQueryClient();
  const toast = useToast();
  const online = useOnline();
  const editors = useQuery({ ...editorsQuery(space.id), enabled: active });
  const [confirming, setConfirming] = useState<Member | null>(null);

  const path = (member: Member) => `/spaces/${space.id}/recipes/editors/${member.user.id}`;
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: editorsQuery(space.id).queryKey });
  const grant = useMutation({
    mutationFn: (member: Member) => api.put(path(member)),
    onSuccess: async (_d, member) => {
      await refresh();
      setConfirming(null);
      toast(`${member.user.username} peut modifier tes recettes dans ${space.name}`, {
        tone: "success",
      });
    },
  });
  const revoke = useMutation({
    mutationFn: (member: Member) => api.delete(path(member)),
    onSuccess: async (_d, member) => {
      await refresh();
      toast(`${member.user.username} ne peut plus modifier tes recettes`, {
        action: {
          label: "Annuler",
          onAction: () => {
            void api.put(path(member)).then(refresh);
          },
        },
      });
    },
    onError: (error) => toast(errorMessage(error), { tone: "danger" }),
  });

  if (!active) return null;
  const granted = new Set(editors.data?.granted);
  const grantedBy = new Set(editors.data?.grantedBy);
  const name = confirming?.user.username ?? "";

  return {
    lines: (member) => [
      ...(granted.has(member.user.id) ? ["Peut modifier tes recettes"] : []),
      ...(grantedBy.has(member.user.id) ? ["Tu peux modifier ses recettes"] : []),
    ],
    items: (member) =>
      member.user.id === selfId || !editors.data
        ? []
        : [
            granted.has(member.user.id)
              ? {
                  id: REVOKE,
                  label: "Ne plus laisser modifier mes recettes",
                  icon: "x",
                  disabled: !online,
                }
              : {
                  id: GRANT,
                  label: "Laisser modifier mes recettes",
                  icon: "pencil",
                  disabled: !online,
                },
          ],
    onSelect: (member, id) => {
      if (id === GRANT) {
        grant.reset();
        setConfirming(member);
      } else if (id === REVOKE) revoke.mutate(member);
    },
    element: (
      <Sheet
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title={`Laisser ${name} modifier tes recettes`}
      >
        <div className="fm-stack">
          <p className="m-0">
            {name} pourra modifier toutes tes recettes visibles dans {space.name}, présentes et à
            venir : contenu, tags et photo.
          </p>
          <p className="m-0">
            Ses modifications valent partout où elles sont partagées. L'historique garde chaque
            version, mais une photo remplacée est perdue.
          </p>
          <p className="m-0 text-ink-muted">
            Supprimer, partager et trancher les suggestions restent à toi. Tu peux retirer ce droit
            quand tu veux.
          </p>
          <FormAlert message={grant.isError ? errorMessage(grant.error) : undefined} />
          <SheetFooter>
            <Button
              variant="primary"
              block
              disabled={grant.isPending || !online}
              onClick={() => confirming && grant.mutate(confirming)}
            >
              Laisser modifier
            </Button>
          </SheetFooter>
        </div>
      </Sheet>
    ),
  };
}
