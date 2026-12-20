import { createFileRoute, Navigate, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Loading, Page } from "@/components/site";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw redirect({ to: "/auth", search: { retour: location.href } });
  },
  component: AuthenticatedLayout,
});

/** Child pages render only once the session is known, so they can rely on a signed-in user. */
function AuthenticatedLayout() {
  const { user, ready } = useAuth();
  if (!ready) return <Page><Loading /></Page>;
  if (!user) return <Navigate to="/auth" />;
  return <Outlet />;
}
