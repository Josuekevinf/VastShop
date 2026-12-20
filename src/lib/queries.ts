import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AMOUNT_RANGES } from "@/lib/format";
import type { Database } from "@/integrations/supabase/types";

export const LISTING_CARD =
  "id,title,price,price_mode,photos,city,district,type,condition,created_at,is_featured,seller:profiles!listings_seller_id_fkey(display_name,is_verified,is_demo)" as const;
export const PROJECT_CARD =
  "id,name,image_url,city,stage,summary,amount_sought,counterpart_type,equity_percent,counterpart_note,published_at,sector:sectors(name),owner:profiles!projects_owner_id_fkey(display_name,is_verified,is_demo)" as const;

export const PAGE_SIZE = 12;

export const categoriesQuery = queryOptions({
  queryKey: ["categories"],
  queryFn: async () => {
    const { data, error } = await supabase.from("categories").select("*").order("sort_order").order("name");
    if (error) throw error;
    return data;
  },
  staleTime: 5 * 60_000,
});

export const sectorsQuery = queryOptions({
  queryKey: ["sectors"],
  queryFn: async () => {
    const { data, error } = await supabase.from("sectors").select("*").order("sort_order").order("name");
    if (error) throw error;
    return data;
  },
  staleTime: 5 * 60_000,
});

export type ListingFilters = {
  q?: string | undefined;
  categorie?: string | undefined;
  ville?: string | undefined;
  type?: string | undefined;
  min?: number | undefined;
  max?: number | undefined;
  tri?: string | undefined;
  page?: number | undefined;
};

function cleanTerm(q: string): string {
  return q.replace(/[%,()*\\]/g, " ").trim().slice(0, 60);
}

export const listingsQuery = (f: ListingFilters) =>
  queryOptions({
    queryKey: ["listings", f],
    queryFn: async () => {
      const page = Math.max(1, f.page ?? 1);
      let q = supabase
        .from("listings")
        .select(LISTING_CARD)
        .eq("status", "active")
        .eq("moderation_hidden", false)
        .gt("expires_at", new Date().toISOString());
      const term = f.q ? cleanTerm(f.q) : "";
      if (term) q = q.or(`title.ilike.%${term}%,description.ilike.%${term}%`);
      if (f.categorie) q = q.eq("category_id", f.categorie);
      if (f.ville) q = q.eq("city", f.ville);
      if (f.type === "bien" || f.type === "service") q = q.eq("type", f.type);
      if (f.min != null && f.min > 0) q = q.gte("price", f.min);
      if (f.max != null && f.max > 0) q = q.lte("price", f.max);
      // Featured listings first (inactive while the platform is free, ready for later).
      q = q.order("is_featured", { ascending: false });
      if (f.tri === "prix_asc") q = q.order("price", { ascending: true, nullsFirst: false });
      else if (f.tri === "prix_desc") q = q.order("price", { ascending: false, nullsFirst: false });
      else q = q.order("created_at", { ascending: false });
      q = q.order("id");
      const from = (page - 1) * PAGE_SIZE;
      const { data, error } = await q.range(from, from + PAGE_SIZE);
      if (error) throw error;
      return { items: data.slice(0, PAGE_SIZE), hasMore: data.length > PAGE_SIZE, page };
    },
  });

export const listingQuery = (id: string) =>
  queryOptions({
    queryKey: ["listing", id],
    queryFn: async () => {
      if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound();
      const { data, error } = await supabase
        .from("listings")
        .select("*,category:categories(name),seller:profiles!listings_seller_id_fkey(id,display_name,city,is_verified,is_demo,whatsapp_public,created_at)")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      return data;
    },
  });

export const sellerListingsQuery = (sellerId: string, exceptId: string) =>
  queryOptions({
    queryKey: ["listings", "seller", sellerId, exceptId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("listings")
        .select(LISTING_CARD)
        .eq("seller_id", sellerId)
        .eq("status", "active")
        .eq("moderation_hidden", false)
        .gt("expires_at", new Date().toISOString())
        .neq("id", exceptId)
        .order("created_at", { ascending: false })
        .limit(4);
      if (error) throw error;
      return data;
    },
  });

export type ProjectFilters = {
  secteur?: string | undefined;
  ville?: string | undefined;
  stade?: string | undefined;
  montant?: string | undefined;
  page?: number | undefined;
};

const STAGES: Database["public"]["Enums"]["project_stage"][] = ["idee", "demarrage", "en_activite", "croissance"];

export const projectsQuery = (f: ProjectFilters) =>
  queryOptions({
    queryKey: ["projects", f],
    queryFn: async () => {
      const page = Math.max(1, f.page ?? 1);
      let q = supabase.from("projects").select(PROJECT_CARD).eq("status", "publie").eq("moderation_hidden", false);
      if (f.secteur) q = q.eq("sector_id", f.secteur);
      if (f.ville) q = q.eq("city", f.ville);
      const stage = STAGES.find((s) => s === f.stade);
      if (stage) q = q.eq("stage", stage);
      const range = AMOUNT_RANGES.find((r) => r.id === f.montant);
      if (range) {
        q = q.gte("amount_sought", range.min);
        if (range.max != null) q = q.lt("amount_sought", range.max);
      }
      const from = (page - 1) * PAGE_SIZE;
      const { data, error } = await q
        .order("is_featured", { ascending: false })
        .order("published_at", { ascending: false })
        .order("id")
        .range(from, from + PAGE_SIZE);
      if (error) throw error;
      return { items: data.slice(0, PAGE_SIZE), hasMore: data.length > PAGE_SIZE, page };
    },
  });

export const projectQuery = (id: string) =>
  queryOptions({
    queryKey: ["project", id],
    queryFn: async () => {
      if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound();
      const { data, error } = await supabase
        .from("projects")
        .select("*,sector:sectors(name),owner:profiles!projects_owner_id_fkey(id,display_name,city,is_verified,is_demo,whatsapp_public)")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      return data;
    },
  });

async function fetchHome() {
  const [l, p] = await Promise.all([
    supabase
      .from("listings")
      .select(LISTING_CARD)
      .eq("status", "active")
      .eq("moderation_hidden", false)
      .gt("expires_at", new Date().toISOString())
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("projects")
      .select(PROJECT_CARD)
      .eq("status", "publie")
      .eq("moderation_hidden", false)
      .order("is_featured", { ascending: false })
      .order("published_at", { ascending: false })
      .limit(4),
  ]);
  if (l.error) throw l.error;
  if (p.error) throw p.error;
  return { listings: l.data, projects: p.data };
}

export const homeQuery = queryOptions({ queryKey: ["home"], queryFn: fetchHome });

type Home = Awaited<ReturnType<typeof fetchHome>>;
export type ListingCardData = Home["listings"][number];
export type ProjectCardData = Home["projects"][number];
