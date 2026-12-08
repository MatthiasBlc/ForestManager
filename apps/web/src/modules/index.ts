// Liste statique des modules web [D71] : seul endroit qui importe les manifestes.
import type { WebModule } from "../app/registry.ts";
import { homeModule } from "./home/manifest.ts";
import { mealPlanModule } from "./meal-plan/manifest.ts";
import { recipesModule } from "./recipes/manifest.ts";
import { shoppingModule } from "./shopping/manifest.ts";

export const WEB_MODULES: readonly WebModule[] = [
  homeModule,
  recipesModule,
  mealPlanModule,
  shoppingModule,
];
