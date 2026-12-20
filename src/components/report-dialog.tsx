import { useState } from "react";
import { Flag } from "lucide-react";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Field, selectClass } from "@/components/site";
import { errorMessage } from "@/lib/format";

const REASONS = ["Arnaque ou fraude suspectée", "Contenu trompeur ou faux", "Contenu illicite ou choquant", "Doublon ou spam", "Harcèlement", "Autre"];

export function ReportDialog({ targetType, targetId, label = "Signaler" }: { targetType: "annonce" | "projet" | "conversation" | "utilisateur"; targetId: string; label?: string }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0] ?? "Autre");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!user) return;
    setBusy(true);
    const { error } = await supabase.from("reports").insert({
      reporter_id: user.id, target_type: targetType, target_id: targetId, reason, details: details.trim().slice(0, 1000),
    });
    setBusy(false);
    if (error) { toast.error(errorMessage(error)); return; }
    toast.success("Signalement envoyé. Merci, notre équipe va l'examiner.");
    setOpen(false);
    setDetails("");
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground"><Flag />{label}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Signaler un contenu</DialogTitle>
          <DialogDescription>Votre signalement est transmis à l'équipe de modération de VastShop.</DialogDescription>
        </DialogHeader>
        {user ? (
          <div className="grid gap-4">
            <Field label="Motif" htmlFor="report-reason">
              <select id="report-reason" className={selectClass} value={reason} onChange={(e) => setReason(e.target.value)}>
                {REASONS.map((r) => <option key={r}>{r}</option>)}
              </select>
            </Field>
            <Field label="Précisions (facultatif)" htmlFor="report-details">
              <Textarea id="report-details" maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} rows={4} />
            </Field>
            <DialogFooter>
              <Button onClick={submit} disabled={busy}>{busy ? "Envoi…" : "Envoyer le signalement"}</Button>
            </DialogFooter>
          </div>
        ) : (
          <p className="text-sm">
            <Link to="/auth" className="font-medium text-primary underline">Connectez-vous</Link> pour envoyer un signalement.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
