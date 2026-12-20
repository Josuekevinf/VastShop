import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Ban, MessageCircle, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, Loading, Notice, Page, VerifiedBadge } from "@/components/site";
import { ReportDialog } from "@/components/report-dialog";
import { useAuth } from "@/hooks/use-auth";
import { useAction } from "@/hooks/use-action";
import { conversationsQuery, messagesQuery } from "@/lib/account-queries";
import { errorMessage, SAFETY_NOTICE, whatsappLink } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/messagerie")({
  validateSearch: (s: Record<string, unknown>): { c?: string } => (typeof s["c"] === "string" ? { c: s["c"] } : {}),
  head: () => ({ meta: [{ title: "Messagerie — VastShop" }, { name: "robots", content: "noindex" }] }),
  component: InboxPage,
});

type Conv = NonNullable<ReturnType<typeof useConversations>["data"]>["items"][number];
function useConversations(uid: string) {
  return useQuery(conversationsQuery(uid));
}

function timeLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return today ? d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

function InboxPage() {
  const { c } = Route.useSearch();
  const { user } = useAuth();
  const navigate = useNavigate();
  const convs = useConversations(user!.id);
  const current = convs.data?.items.find((x) => x.id === c);

  return (
    <Page className="max-w-5xl">
      <h1 className="mb-4 text-2xl font-bold md:text-3xl">Messagerie</h1>
      <div className="mb-4"><Notice tone="warn">{SAFETY_NOTICE}</Notice></div>
      {convs.isLoading ? <Loading /> : !convs.data?.items.length ? (
        <EmptyState title="Aucune conversation pour le moment">Contactez un vendeur depuis une annonce, ou un porteur depuis un projet.</EmptyState>
      ) : (
        <div className="grid overflow-hidden rounded-xl border bg-card shadow-card md:grid-cols-[300px_1fr]">
          <ul className={cn("max-h-[70vh] overflow-y-auto border-r", c && "hidden md:block")}>
            {convs.data.items.map((x) => {
              const other = x.initiator_id === user!.id ? x.recipient : x.initiator;
              const unread = convs.data.unread[x.id] ?? 0;
              return (
                <li key={x.id}>
                  <button type="button" onClick={() => navigate({ to: "/messagerie", search: { c: x.id } })}
                    className={cn("flex w-full flex-col gap-0.5 border-b px-4 py-3 text-left hover:bg-accent", x.id === c && "bg-accent")}>
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold">{other?.display_name ?? "Utilisateur"}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{timeLabel(x.last_message_at)}</span>
                    </span>
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs text-muted-foreground">{x.listing ? `Annonce : ${x.listing.title}` : x.project ? `Projet : ${x.project.name}` : "Élément supprimé"}</span>
                      {unread > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">{unread}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className={cn("min-h-[60vh]", !c && "hidden md:block")}>
            {current ? (
              <Thread key={current.id} conv={current} uid={user!.id} blocked={convs.data.blocked} onBack={() => navigate({ to: "/messagerie", search: {} })} />
            ) : (
              <div className="grid h-full place-items-center p-8 text-center text-sm text-muted-foreground">
                <span className="grid place-items-center gap-2"><MessageCircle className="size-8" />Choisissez une conversation.</span>
              </div>
            )}
          </div>
        </div>
      )}
    </Page>
  );
}

function Thread({ conv, uid, blocked, onBack }: { conv: Conv; uid: string; blocked: string[]; onBack: () => void }) {
  const qc = useQueryClient();
  const act = useAction();
  const msgs = useQuery(messagesQuery(conv.id));
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const other = conv.initiator_id === uid ? conv.recipient : conv.initiator;
  const otherId = conv.initiator_id === uid ? conv.recipient_id : conv.initiator_id;
  const iBlocked = blocked.includes(otherId);
  const about = conv.listing ? `votre annonce « ${conv.listing.title} »` : conv.project ? `votre projet « ${conv.project.name} »` : "VastShop";
  const wa = whatsappLink(other?.whatsapp_public, `Bonjour, je vous écris au sujet de ${about} sur VastShop.`);
  const count = msgs.data?.length ?? 0;
  const unreadFromOther = msgs.data?.some((m) => m.sender_id !== uid && !m.read_at) ?? false;

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [count]);

  useEffect(() => {
    if (!unreadFromOther) return;
    void supabase.rpc("mark_conversation_read", { _conversation_id: conv.id }).then(() => {
      void qc.invalidateQueries({ queryKey: ["conversations"] });
      void qc.invalidateQueries({ queryKey: ["unread"] });
    });
  }, [conv.id, unreadFromOther, qc]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text) return;
    setBusy(true);
    const { error } = await supabase.from("messages").insert({ conversation_id: conv.id, sender_id: uid, body: text.slice(0, 2000) });
    setBusy(false);
    if (error) {
      toast.error(error.message.includes("row-level security") ? "Message impossible : l'un de vous a bloqué l'autre, ou votre compte est suspendu." : errorMessage(error));
      return;
    }
    setBody("");
    await qc.invalidateQueries({ queryKey: ["messages", conv.id] });
    await qc.invalidateQueries({ queryKey: ["conversations"] });
  }

  async function toggleBlock() {
    await act(
      () => (iBlocked
        ? supabase.from("user_blocks").delete().eq("blocker_id", uid).eq("blocked_id", otherId)
        : supabase.from("user_blocks").insert({ blocker_id: uid, blocked_id: otherId })),
      iBlocked ? "Utilisateur débloqué" : "Utilisateur bloqué : il ne peut plus vous écrire",
      ["conversations"],
    );
  }

  return (
    <div className="flex h-full max-h-[75vh] flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
        <Button variant="ghost" size="icon" className="md:hidden" onClick={onBack} aria-label="Retour"><ArrowLeft /></Button>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-semibold">{other?.display_name}{other?.is_verified && <VerifiedBadge compact />}</p>
          <p className="truncate text-xs text-muted-foreground">
            {conv.listing ? <Link to="/annonces/$id" params={{ id: conv.listing.id }} className="underline">{conv.listing.title}</Link>
              : conv.project ? <Link to="/projets/$id" params={{ id: conv.project.id }} className="underline">{conv.project.name}</Link> : null}
          </p>
        </div>
        {wa && <Button asChild size="sm" variant="outline"><a href={wa} target="_blank" rel="noreferrer">WhatsApp</a></Button>}
        <Button size="sm" variant="ghost" onClick={toggleBlock}><Ban />{iBlocked ? "Débloquer" : "Bloquer"}</Button>
        <ReportDialog targetType="conversation" targetId={conv.id} />
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {msgs.isLoading ? <Loading /> : msgs.data?.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground">Écrivez le premier message.</p>
        ) : msgs.data?.map((m) => (
          <div key={m.id} className={cn("flex", m.sender_id === uid ? "justify-end" : "justify-start")}>
            <div className={cn("max-w-[80%] rounded-2xl px-3 py-2 text-sm", m.sender_id === uid ? "bg-primary text-primary-foreground" : "bg-muted")}>
              <p className="whitespace-pre-line break-words">{m.body}</p>
              <p className={cn("mt-1 text-right text-[10px]", m.sender_id === uid ? "text-primary-foreground/70" : "text-muted-foreground")}>
                {timeLabel(m.created_at)}{m.sender_id === uid && m.read_at ? " · lu" : ""}
              </p>
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>
      <form onSubmit={send} className="flex items-end gap-2 border-t p-3">
        <Textarea rows={2} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} placeholder={iBlocked ? "Vous avez bloqué cet utilisateur." : "Votre message…"} disabled={iBlocked}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(min-width: 768px)").matches) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
        <Button type="submit" size="icon" disabled={busy || !body.trim() || iBlocked} aria-label="Envoyer"><Send /></Button>
      </form>
    </div>
  );
}
