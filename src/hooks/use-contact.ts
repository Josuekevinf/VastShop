import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { errorMessage } from "@/lib/format";

/** Opens (or resumes) the internal conversation about a listing or a project. */
export function useContact() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  async function contact(target: { listingId: string } | { projectId: string }) {
    if (!user) {
      await navigate({ to: "/auth" });
      return;
    }
    setBusy(true);
    // The database function accepts NULL for the unused target.
    const args = {
      _listing_id: "listingId" in target ? target.listingId : null,
      _project_id: "projectId" in target ? target.projectId : null,
    } as unknown as { _listing_id: string; _project_id: string };
    const { data, error } = await supabase.rpc("start_conversation", args);
    setBusy(false);
    if (error || !data) {
      toast.error(errorMessage(error));
      return;
    }
    await navigate({ to: "/messagerie", search: { c: data } });
  }

  return { contact, busy };
}
