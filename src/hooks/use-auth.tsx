import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import type { AppRole } from "@/lib/format";

type Account = {
  profile: Tables<"profiles"> | null;
  priv: Tables<"profile_private"> | null;
  kyc: Tables<"identity_verifications"> | null;
  roles: AppRole[];
};

type AuthState = {
  user: User | null;
  ready: boolean;
  account: Account | null;
  accountLoading: boolean;
  isVerified: boolean;
  hasRole: (role: AppRole) => boolean;
  /** Role active AND identity verified AND account not suspended. */
  canAct: (role: AppRole) => boolean;
  refreshAccount: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

async function fetchAccount(userId: string): Promise<Account> {
  const [profile, priv, kyc, roles] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("profile_private").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("identity_verifications").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", userId),
  ]);
  if (profile.error) throw profile.error;
  return {
    profile: profile.data,
    priv: priv.data,
    kyc: kyc.data,
    roles: (roles.data ?? []).map((r) => r.role),
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const queryClient = useQueryClient();
  const router = useRouter();

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION") {
        setUser(session?.user ?? null);
        setReady(true);
        return;
      }
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      setUser(session?.user ?? null);
      setReady(true);
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient, router]);

  const accountQuery = useQuery({
    queryKey: ["account", user?.id ?? "none"],
    queryFn: () => fetchAccount(user!.id),
    enabled: !!user,
    staleTime: 30_000,
  });
  const account = user ? (accountQuery.data ?? null) : null;

  const signOut = useCallback(async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await router.navigate({ to: "/", replace: true });
  }, [queryClient, router]);

  const banned = account?.profile?.is_banned === true;
  useEffect(() => {
    if (banned) {
      toast.error("Votre compte a été banni. Vous avez été déconnecté.");
      void signOut();
    }
  }, [banned, signOut]);

  const value = useMemo<AuthState>(() => {
    const roles = account?.roles ?? [];
    const verified = account?.profile?.is_verified === true;
    const suspended = account?.profile?.is_suspended === true || account?.profile?.is_banned === true;
    return {
      user,
      ready,
      account,
      accountLoading: !!user && accountQuery.isLoading,
      isVerified: verified,
      hasRole: (r) => roles.includes(r),
      canAct: (r) => roles.includes(r) && verified && !suspended,
      refreshAccount: async () => {
        await queryClient.invalidateQueries({ queryKey: ["account"] });
      },
      signOut,
    };
  }, [user, ready, account, accountQuery.isLoading, queryClient, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé dans AuthProvider");
  return ctx;
}
