import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { LISTING_CARD, PROJECT_CARD } from "@/lib/queries";

export const myListingsQuery = (uid: string) =>
  queryOptions({
    queryKey: ["my-listings", uid],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("listings")
        .select("id,title,price,price_mode,photos,status,expires_at,views_count,contacts_count,moderation_hidden,created_at")
        .eq("seller_id", uid)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(200);
      if (error) throw error;
      return data;
    },
  });

export const myProjectsQuery = (uid: string) =>
  queryOptions({
    queryKey: ["my-projects", uid],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projects")
        .select("id,name,status,status_reason,amount_sought,views_count,downloads_count,contacts_count,updated_at,follows:project_follows(count)")
        .eq("owner_id", uid)
        .order("updated_at", { ascending: false })
        .order("id")
        .limit(100);
      if (error) throw error;
      return data;
    },
  });

export const favoritesQuery = (uid: string) =>
  queryOptions({
    queryKey: ["favorites", uid],
    queryFn: async () => {
      const [f, p] = await Promise.all([
        supabase.from("favorites").select(`listing:listings(${LISTING_CARD})` as const).eq("user_id", uid).order("created_at", { ascending: false }).limit(100),
        supabase.from("project_follows").select(`project:projects(${PROJECT_CARD})` as const).eq("user_id", uid).order("created_at", { ascending: false }).limit(100),
      ]);
      if (f.error) throw f.error;
      if (p.error) throw p.error;
      return {
        listings: f.data.flatMap((r) => (r.listing ? [r.listing] : [])),
        projects: p.data.flatMap((r) => (r.project ? [r.project] : [])),
      };
    },
  });

export const isFavoriteQuery = (uid: string, listingId: string) =>
  queryOptions({
    queryKey: ["favorites", uid, "one", listingId],
    queryFn: async () => {
      const { data, error } = await supabase.from("favorites").select("listing_id").eq("user_id", uid).eq("listing_id", listingId).maybeSingle();
      if (error) throw error;
      return data != null;
    },
  });

export const isFollowingQuery = (uid: string, projectId: string) =>
  queryOptions({
    queryKey: ["favorites", uid, "follow", projectId],
    queryFn: async () => {
      const { data, error } = await supabase.from("project_follows").select("project_id").eq("user_id", uid).eq("project_id", projectId).maybeSingle();
      if (error) throw error;
      return data != null;
    },
  });

/** Full file of a project: returns null for anyone the access rules do not allow. */
export const projectDetailsQuery = (uid: string, projectId: string) =>
  queryOptions({
    queryKey: ["project-details", projectId, uid],
    queryFn: async () => {
      const [d, n] = await Promise.all([
        supabase.from("project_details").select("*").eq("project_id", projectId).maybeSingle(),
        supabase.from("nda_acceptances").select("accepted_at").eq("project_id", projectId).eq("user_id", uid).maybeSingle(),
      ]);
      if (d.error) throw d.error;
      return { details: d.data, ndaAcceptedAt: n.data?.accepted_at ?? null };
    },
  });

export const editListingQuery = (id: string) =>
  queryOptions({
    queryKey: ["edit-listing", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("listings").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
    staleTime: 0,
  });

export const editProjectQuery = (id: string) =>
  queryOptions({
    queryKey: ["edit-project", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("projects").select("*,details:project_details(*)").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
    staleTime: 0,
  });

const PARTY = "id,display_name,is_verified,whatsapp_public" as const;

export const conversationsQuery = (uid: string) =>
  queryOptions({
    queryKey: ["conversations", uid],
    queryFn: async () => {
      const [c, u, b] = await Promise.all([
        supabase
          .from("conversations")
          .select(`id,listing_id,project_id,initiator_id,recipient_id,last_message_at,listing:listings(id,title),project:projects(id,name),initiator:profiles!conversations_initiator_id_fkey(${PARTY}),recipient:profiles!conversations_recipient_id_fkey(${PARTY})` as const)
          .or(`initiator_id.eq.${uid},recipient_id.eq.${uid}`)
          .order("last_message_at", { ascending: false })
          .order("id")
          .limit(100),
        supabase.from("messages").select("conversation_id").is("read_at", null).neq("sender_id", uid).limit(500),
        supabase.from("user_blocks").select("blocked_id").eq("blocker_id", uid),
      ]);
      if (c.error) throw c.error;
      const unread: Record<string, number> = {};
      for (const m of u.data ?? []) unread[m.conversation_id] = (unread[m.conversation_id] ?? 0) + 1;
      return { items: c.data, unread, blocked: (b.data ?? []).map((r) => r.blocked_id) };
    },
    refetchInterval: 30_000,
  });

export const messagesQuery = (conversationId: string) =>
  queryOptions({
    queryKey: ["messages", conversationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("id,body,sender_id,created_at,read_at")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(200);
      if (error) throw error;
      return data.reverse();
    },
    refetchInterval: 15_000,
    staleTime: 0,
  });
