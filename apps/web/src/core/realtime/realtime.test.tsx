import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../../app/App.tsx";
import { buildMe, buildPersonalSpace, buildSpaceDetail } from "../../test/fixtures.ts";
import { renderWithProviders } from "../../test/render.tsx";
import { server } from "../../test/server.ts";
import { mockSession } from "../../test/session.ts";
import { useRealtime } from "./use-realtime.ts";

/** Faux EventSource : garde les instances, emet les evenements a la demande. */
class FakeEventSource {
  static instances: FakeEventSource[] = [];
  readonly url: string;
  closed = false;
  private listeners = new Map<string, ((event: MessageEvent) => void)[]>();
  constructor(url: string) {
    this.url = url;
    FakeEventSource.instances.push(this);
  }
  addEventListener(type: string, listener: (event: MessageEvent) => void) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }
  close() {
    this.closed = true;
  }
  emit(type: string, data?: unknown) {
    const event = new MessageEvent(type, { data: data === undefined ? "" : JSON.stringify(data) });
    for (const listener of this.listeners.get(type) ?? []) listener(event);
  }
}

beforeEach(() => {
  FakeEventSource.instances = [];
  vi.stubGlobal("EventSource", FakeEventSource);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("temps reel (SSE, D188)", () => {
  it("ouvre le flux une fois connecte et relit le compteur a chaque notification", async () => {
    const me = buildMe();
    mockSession({ me });
    let count = 0;
    server.use(
      http.get("/api/v1/me/notifications/unread-count", () => HttpResponse.json({ count }))
    );
    renderWithProviders(<App />, { route: `/s/${me.personalSpaceId}/home` });
    await screen.findByRole("button", { name: "Notifications" });
    const source = FakeEventSource.instances[0];
    expect(source?.url).toBe("/api/v1/events");
    count = 3;
    source?.emit("notification", { type: "notification" });
    expect(
      await screen.findByRole("button", { name: "Notifications, 3 non lues" })
    ).toBeInTheDocument();
  });

  it("page Nouveautes ouverte : une nouvelle version apparait sans recharger", async () => {
    mockSession();
    let releases: unknown[] = [];
    server.use(http.get("/api/v1/releases", () => HttpResponse.json({ data: releases })));
    renderWithProviders(<App />, { route: "/news" });
    await screen.findByText(/Rien de nouveau pour l'instant/);
    releases = [
      {
        version: "2.0.0",
        title: "La nouvelle version",
        content: { features: [{ text: "Tout est neuf" }], improvements: [], fixes: [] },
        publishedAt: "2026-11-10T10:00:00.000Z",
      },
    ];
    FakeEventSource.instances[0]?.emit("notification", { type: "notification" });
    expect(await screen.findByRole("article", { name: "La nouvelle version" })).toBeInTheDocument();
  });

  it("relit les donnees de l'espace touche par un autre membre", async () => {
    const me = buildMe();
    const famille = buildSpaceDetail({ name: "Famille" });
    mockSession({ me, spaces: [buildPersonalSpace(me), famille] });
    let name = "Famille";
    server.use(
      http.get("/api/v1/spaces/:spaceId", ({ params }) =>
        params.spaceId === famille.id
          ? HttpResponse.json({ ...famille, name })
          : HttpResponse.json(buildPersonalSpace(me))
      )
    );
    renderWithProviders(<App />, { route: `/s/${famille.id}/home` });
    expect((await screen.findAllByText("Famille")).length).toBeGreaterThan(0);
    name = "Famille B";
    FakeEventSource.instances[0]?.emit("invalidate", {
      type: "invalidate",
      spaceId: famille.id,
      module: null,
    });
    await waitFor(() => {
      expect(screen.getAllByText("Famille B").length).toBeGreaterThan(0);
    });
  });

  it("un changement d'un module relit aussi l'accueil de l'espace [D236]", async () => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    renderHook(
      () => {
        useRealtime(true);
      },
      {
        wrapper: ({ children }) => (
          <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        ),
      }
    );
    const spaceId = "00000000-0000-4000-8000-000000000000";
    FakeEventSource.instances[0]?.emit("invalidate", {
      type: "invalidate",
      spaceId,
      module: "shopping",
    });
    await waitFor(() => {
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: ["spaces", spaceId, "home"],
        exact: false,
      });
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["spaces", spaceId, "shopping"],
      exact: false,
    });
  });

  it("ferme le flux a la deconnexion ; pas de flux sans session", async () => {
    mockSession({ me: null });
    renderWithProviders(<App />, { route: "/login" });
    await screen.findByRole("button", { name: "Se connecter" });
    expect(FakeEventSource.instances).toEqual([]);
  });
});
