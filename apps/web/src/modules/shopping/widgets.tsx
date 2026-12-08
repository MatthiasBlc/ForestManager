// Widget de l'accueil d'un groupe [D236] : le reste a acheter, par section en pastilles
// (pas des lignes : on ne les ouvre pas une a une, on coche dans la liste).
import { shoppingListWidgetSchema } from "@fm/shared";

export function ShoppingList({ data }: { data: Record<string, unknown> }) {
  const parsed = shoppingListWidgetSchema.safeParse(data);
  if (!parsed.success) return null;
  if (parsed.data.toBuy === 0) return <p className="m-0 text-ink-muted">Rien à acheter.</p>;
  return (
    <ul aria-label="Reste à acheter par section" className="fm-shop-counts">
      {parsed.data.sections.map((section) => (
        <li key={section.id ?? "others"}>
          {section.name ?? "Autres"} <b>{section.count}</b>
        </li>
      ))}
    </ul>
  );
}
