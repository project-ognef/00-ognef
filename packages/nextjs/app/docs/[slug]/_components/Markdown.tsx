import type { ReactNode } from "react";
import { type Block, parseMarkdown } from "./parseMarkdown";

const INLINE = /`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)]+)\)/g;
const CODE_CLASS = "rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[0.85em] text-secondary";
const HEADINGS: Record<number, string> = {
  1: "font-display text-3xl font-semibold tracking-tight text-foreground",
  2: "mt-8 font-display text-xl font-semibold text-foreground",
  3: "mt-6 font-display text-base font-semibold text-primary",
};

// Doc bodies are authored in-repo, but keep the scheme allowlist so a future
// pasted link can never become a javascript: URL.
const safeHref = (href: string) => (/^(https?:|\/|#)/i.test(href) ? href : "#");

function renderMatch(m: RegExpMatchArray, key: number): ReactNode {
  if (m[1] !== undefined)
    return (
      <code key={key} className={CODE_CLASS}>
        {m[1]}
      </code>
    );
  if (m[2] !== undefined)
    return (
      <strong key={key} className="font-semibold text-foreground">
        {m[2]}
      </strong>
    );
  if (m[3] !== undefined)
    return (
      <em key={key} className="italic text-foreground/90">
        {m[3]}
      </em>
    );
  return (
    <a key={key} href={safeHref(m[5])} target="_blank" rel="noreferrer" className="link text-primary">
      {m[4]}
    </a>
  );
}

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let cursor = 0;
  for (const m of text.matchAll(INLINE)) {
    const at = m.index ?? 0;
    if (at > cursor) out.push(text.slice(cursor, at));
    out.push(renderMatch(m, at));
    cursor = at + m[0].length;
  }
  out.push(text.slice(cursor));
  return out;
}

const Table = ({ rows }: { rows: string[][] }) => (
  <div className="mt-4 overflow-x-auto rounded-box border border-border">
    <table className="table table-sm bg-panel">
      <thead>
        <tr>
          {rows[0].map((cell, i) => (
            <th key={i} className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
              {inline(cell)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.slice(1).map((row, r) => (
          <tr key={r}>
            {row.map((cell, i) => (
              <td key={i} className="align-top text-sm">
                {inline(cell)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const CodeBlock = ({ code }: { code: string }) => (
  <pre className="mt-4 overflow-x-auto rounded-box border border-border bg-surface-2 p-4 font-mono text-xs leading-relaxed">
    <code>{code}</code>
  </pre>
);

const List = ({ items }: { items: { text: string; nested: boolean }[] }) => (
  <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground marker:text-primary">
    {items.map((item, n) => (
      <li key={n} className={item.nested ? "ml-5 list-[circle]" : undefined}>
        {inline(item.text)}
      </li>
    ))}
  </ul>
);

function renderBlock(block: Block, key: number) {
  if (block.kind === "code") return <CodeBlock key={key} code={block.code} />;
  if (block.kind === "table") return <Table key={key} rows={block.rows} />;
  if (block.kind === "list") return <List key={key} items={block.items} />;
  if (block.kind === "heading") {
    const Tag = block.level === 1 ? "h1" : block.level === 2 ? "h2" : "h3";
    return (
      <Tag key={key} className={HEADINGS[block.level]}>
        {inline(block.text)}
      </Tag>
    );
  }
  return (
    <p key={key} className="mt-3 text-sm leading-relaxed text-muted-foreground">
      {inline(block.text)}
    </p>
  );
}

export const Markdown = ({ source }: { source: string }) => <div>{parseMarkdown(source).map(renderBlock)}</div>;
