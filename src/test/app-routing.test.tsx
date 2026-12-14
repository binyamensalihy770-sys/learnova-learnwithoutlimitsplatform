import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
function matchRoute(path: string) {
  const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
  return router.matchRoutes(path);
}

describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    expect(matchRoute("/").at(-1)?.routeId).not.toBe(rootRouteId);
  });

  // The generated route tree is what the client router matches against, so a route
  // missing from it (a stale src/routeTree.gen.ts) renders the 404 page for a page
  // that exists on disk.
  it.each([
    ["/timetables", "/_authenticated/timetables"],
    ["/progress", "/_authenticated/progress"],
    ["/manage/timetables", "/_authenticated/manage/timetables"],
    ["/manage/performance", "/_authenticated/manage/performance"],
  ])("resolves %s to its own route", (path, routeId) => {
    expect(matchRoute(path).at(-1)?.routeId).toBe(routeId);
  });
});
