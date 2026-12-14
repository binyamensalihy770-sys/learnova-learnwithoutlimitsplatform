import { createFileRoute, redirect } from "@tanstack/react-router";

// The role-aware dashboard is now every user's personal landing space; keep this
// path so existing links and bookmarks still arrive in the right place.
export const Route = createFileRoute("/_authenticated/welcome")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
});
