import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Counts one view per page and per browser session (the owner's own views are ignored by the database). */
export function useRecordView(kind: "annonce" | "projet", id: string) {
  useEffect(() => {
    const key = `vu:${kind}:${id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* stockage indisponible : on compte quand même */
    }
    void supabase.rpc("record_view", { _kind: kind, _id: id });
  }, [kind, id]);
}
