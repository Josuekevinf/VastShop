import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { appUrl, supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, Notice, Page, selectClass } from "@/components/site";
import { CITIES, COUNTRIES, errorMessage } from "@/lib/format";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { retour?: string } =>
    typeof s["retour"] === "string" && s["retour"].startsWith("/") ? { retour: s["retour"] } : {},
  head: () => ({ meta: [{ title: "Connexion et inscription — VastShop" }, { name: "description", content: "Créez votre compte VastShop ou connectez-vous." }] }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { retour } = Route.useSearch();
  const [mode, setMode] = useState<"connexion" | "inscription" | "oubli">("connexion");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [f, setF] = useState({ email: "", password: "", first_name: "", last_name: "", phone: "", city: "Douala", country: "Cameroun", whatsapp: "", show_whatsapp: false, consent: false });
  const set = (k: keyof typeof f, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    if (mode === "connexion") {
      const { error } = await supabase.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
      setBusy(false);
      if (error) { toast.error("E-mail ou mot de passe incorrect, ou e-mail non confirmé."); return; }
      if (retour) await navigate({ href: retour });
      else await navigate({ to: "/compte" });
      return;
    }
    if (mode === "oubli") {
      const { error } = await supabase.auth.resetPasswordForEmail(f.email.trim(), { redirectTo: appUrl("/reinitialiser-mot-de-passe") });
      setBusy(false);
      if (error) { toast.error(errorMessage(error)); return; }
      toast.success("Si un compte existe pour cette adresse, un lien de réinitialisation vient d'être envoyé.");
      setMode("connexion");
      return;
    }
    if (!f.consent) { setBusy(false); toast.error("Vous devez accepter les conditions pour créer un compte."); return; }
    if (f.password.length < 8) { setBusy(false); toast.error("Le mot de passe doit contenir au moins 8 caractères."); return; }
    const { email, password, ...meta } = f;
    const { error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: appUrl("/compte"), data: meta } });
    setBusy(false);
    if (error) { toast.error(errorMessage(error)); return; }
    setSent(true);
  }

  if (sent) {
    return <Page className="max-w-md"><Notice>Compte créé. Ouvrez le lien de confirmation envoyé à {f.email} pour activer votre compte, puis connectez-vous.</Notice></Page>;
  }

  return (
    <Page className="max-w-md">
      <h1 className="text-2xl font-bold">{mode === "connexion" ? "Connexion" : mode === "oubli" ? "Mot de passe oublié" : "Créer un compte"}</h1>
      <form onSubmit={submit} className="mt-5 grid gap-4 rounded-xl border bg-card p-4 shadow-card">
        {mode === "inscription" && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Prénom" htmlFor="fn"><Input id="fn" required maxLength={60} value={f.first_name} onChange={(e) => set("first_name", e.target.value)} /></Field>
              <Field label="Nom" htmlFor="ln"><Input id="ln" required maxLength={60} value={f.last_name} onChange={(e) => set("last_name", e.target.value)} /></Field>
            </div>
            <Field label="Téléphone" htmlFor="ph"><Input id="ph" type="tel" required maxLength={30} value={f.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Ville" htmlFor="city"><select id="city" className={selectClass} value={f.city} onChange={(e) => set("city", e.target.value)}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
              <Field label="Pays" htmlFor="country"><select id="country" className={selectClass} value={f.country} onChange={(e) => set("country", e.target.value)}>{COUNTRIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            </div>
            <Field label="Numéro WhatsApp" htmlFor="wa"><Input id="wa" type="tel" maxLength={30} value={f.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} /></Field>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.show_whatsapp} onChange={(e) => set("show_whatsapp", e.target.checked)} />Afficher mon WhatsApp sur mes annonces et projets</label>
          </>
        )}
        <Field label="Adresse e-mail" htmlFor="em"><Input id="em" type="email" required maxLength={255} autoComplete="email" value={f.email} onChange={(e) => set("email", e.target.value)} /></Field>
        {mode !== "oubli" && (
          <Field label="Mot de passe" htmlFor="pw" hint={mode === "inscription" ? "8 caractères minimum." : undefined}>
            <Input id="pw" type="password" required minLength={mode === "inscription" ? 8 : 1} autoComplete={mode === "inscription" ? "new-password" : "current-password"} value={f.password} onChange={(e) => set("password", e.target.value)} />
          </Field>
        )}
        {mode === "inscription" && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={f.consent} onChange={(e) => set("consent", e.target.checked)} />
            <span>J'accepte les <Link to="/cgu" className="text-primary underline">CGU</Link>, la <Link to="/confidentialite" className="text-primary underline">politique de confidentialité</Link> et le traitement de mes données personnelles.</span>
          </label>
        )}
        <Button type="submit" disabled={busy}>{busy ? "Patientez…" : mode === "connexion" ? "Se connecter" : mode === "oubli" ? "Recevoir le lien" : "Créer mon compte"}</Button>
        <button type="button" className="text-sm font-medium text-primary underline" onClick={() => setMode(mode === "connexion" ? "inscription" : "connexion")}>
          {mode === "connexion" ? "Pas encore de compte ? S'inscrire" : "Déjà inscrit ? Se connecter"}
        </button>
        {mode === "connexion" && (
          <button type="button" className="text-sm text-muted-foreground underline" onClick={() => setMode("oubli")}>Mot de passe oublié ?</button>
        )}
      </form>
    </Page>
  );
}
