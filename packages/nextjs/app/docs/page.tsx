import Link from "next/link";
import type { NextPage } from "next";
import { DocumentTextIcon } from "@heroicons/react/24/outline";
import { PageHeader } from "~~/components/ognef/PageHeader";
import { listDocs } from "~~/services/ognef/docs";
import { getMetadata } from "~~/utils/scaffold-eth/getMetadata";

export const metadata = getMetadata({
  title: "Strategy Docs",
  description: "Per-track win strategies and design notes for Ognef.",
});

const Docs: NextPage = () => {
  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <PageHeader
        eyebrow="Reference"
        title="Strategy Docs"
        description="Written first, coded second. Each doc is a hackathon win condition mapped to Ognef primitives."
      />
      <div className="mt-6 grid gap-3 md:grid-cols-2">
        {listDocs().map(doc => (
          <Link
            key={doc.slug}
            href={`/docs/${doc.slug}`}
            className="panel group p-4 transition hover:border-primary/40 hover:glow-primary"
          >
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              <DocumentTextIcon className="h-3.5 w-3.5" />
              {doc.slug}
            </div>
            <h3 className="mt-1 font-display font-semibold group-hover:text-primary">{doc.title}</h3>
            <p className="mt-1 text-xs text-muted-foreground">{doc.summary}</p>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default Docs;
