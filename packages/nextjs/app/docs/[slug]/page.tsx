import Link from "next/link";
import { notFound } from "next/navigation";
import { Markdown } from "./_components/Markdown";
import { ArrowLeftIcon } from "@heroicons/react/24/outline";
import { DOC_SLUGS, getDoc } from "~~/services/ognef/docs";
import { getMetadata } from "~~/utils/scaffold-eth/getMetadata";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export const generateStaticParams = async () => DOC_SLUGS.map(slug => ({ slug }));

export const generateMetadata = async (props: PageProps) => {
  const { slug } = await props.params;
  const doc = getDoc(slug);
  return getMetadata({
    title: doc?.title ?? "Doc not found",
    description: doc?.summary ?? "Ognef strategy doc.",
  });
};

const DocPage = async (props: PageProps) => {
  const { slug } = await props.params;
  const doc = getDoc(slug);
  if (!doc) notFound();

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-10">
      <Link
        href="/docs"
        className="mb-6 inline-flex items-center gap-1.5 text-xs text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        All docs
      </Link>
      <article className="panel p-6 sm:p-8">
        <Markdown source={doc.body} />
      </article>
      <div className="mt-8 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">/docs/{slug}</div>
    </div>
  );
};

export default DocPage;
