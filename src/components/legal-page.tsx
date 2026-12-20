import type { ReactNode } from "react";
import { Notice, Page } from "@/components/site";

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Page className="max-w-3xl">
      <h1 className="text-3xl font-bold">{title}</h1>
      <div className="mt-4">
        <Notice tone="warn">Contenu provisoire, à compléter et à faire valider par un conseil juridique avant le lancement.</Notice>
      </div>
      <div className="mt-6 space-y-5 text-[15px] leading-relaxed text-foreground/85 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-foreground [&_li]:ml-5 [&_li]:list-disc">
        {children}
      </div>
    </Page>
  );
}

export function legalHead(title: string, description: string) {
  return { meta: [{ title: `${title} — VastShop` }, { name: "description", content: description }] };
}
