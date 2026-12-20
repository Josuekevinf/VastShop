import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, Notice, Page } from "@/components/site";
import { useAuth } from "@/hooks/use-auth";
import { errorMessage } from "@/lib/format";

export const Route = createFileRoute("/reinitialiser-mot-de-passe")({
  head: () => ({ meta: [{ title: "Nouveau mot de passe — VastShop" }] }),
  component: ResetPage,
});

function ResetPage() {
  const { user, ready } = useAuth();
  const navigate = useNavigate();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pw.length < 8) { toast.error("Le mot de passe doit contenir au moins 8 caractères."); return; }
    if (pw !== pw2) { toast.error("Les deux mots de passe ne correspondent pas."); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) { toast.error(errorMessage(error)); return; }
    toast.success("Mot de passe modifié.");
    await navigate({ to: "/compte" });
  }

  return (
    <Page className="max-w-md">
      <h1 className="text-2xl font-bold">Choisir un nouveau mot de passe</h1>
      {!ready ? (
        <p className="mt-4 text-sm text-muted-foreground">Vérification du lien…</p>
      ) : !user ? (
        <div className="mt-4"><Notice tone="warn">Ce lien est invalide ou a expiré. Redemandez un lien depuis la page de connexion (« Mot de passe oublié ? »).</Notice></div>
      ) : (
        <form onSubmit={submit} className="mt-5 grid gap-4 rounded-xl border bg-card p-4 shadow-card">
          <Field label="Nouveau mot de passe" htmlFor="p1" hint="8 caractères minimum."><Input id="p1" type="password" autoComplete="new-password" required value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
          <Field label="Confirmer le mot de passe" htmlFor="p2"><Input id="p2" type="password" autoComplete="new-password" required value={pw2} onChange={(e) => setPw2(e.target.value)} /></Field>
          <Button type="submit" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer"}</Button>
        </form>
      )}
    </Page>
  );
}
