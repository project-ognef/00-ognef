/*
  The prototype turned doc bodies into an HTML string for
  dangerouslySetInnerHTML. Parsing to a block tree instead lets the renderer
  emit React elements only, so no doc body can inject markup.
*/

export type Block =
  | { kind: "heading"; level: number; text: string }
  | { kind: "list"; items: { text: string; nested: boolean }[] }
  | { kind: "code"; code: string }
  | { kind: "table"; rows: string[][] }
  | { kind: "para"; text: string };

const LIST = /^\s*-\s+/;

const cells = (line: string) =>
  line
    .split("|")
    .slice(1, -1)
    .map(c => c.trim());
const isRow = (line?: string) => Boolean(line && /^\s*\|.*\|\s*$/.test(line));
const isDivider = (line?: string) => Boolean(line && /^\s*\|[\s:|-]+\|\s*$/.test(line));

function takeCode(lines: string[], i: number): [Block, number] {
  const end = lines.indexOf("```", i + 1);
  const stop = end === -1 ? lines.length : end;
  return [{ kind: "code", code: lines.slice(i + 1, stop).join("\n") }, stop];
}

function takeTable(lines: string[], i: number): [Block, number] {
  const rows = [cells(lines[i])];
  let j = i + 2;
  while (isRow(lines[j])) rows.push(cells(lines[j++]));
  return [{ kind: "table", rows }, j - 1];
}

function takeList(lines: string[], i: number): [Block, number] {
  const items: { text: string; nested: boolean }[] = [];
  let j = i;
  while (j < lines.length && LIST.test(lines[j])) {
    items.push({ text: lines[j].replace(LIST, ""), nested: lines[j].startsWith(" ") });
    j++;
  }
  return [{ kind: "list", items }, j - 1];
}

export function parseMarkdown(md: string): Block[] {
  const lines = md.split("\n");
  const blocks: Block[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let taken: [Block, number] | null = null;
    if (line.startsWith("```")) taken = takeCode(lines, i);
    else if (isRow(line) && isDivider(lines[i + 1])) taken = takeTable(lines, i);
    else if (LIST.test(line)) taken = takeList(lines, i);
    if (taken) {
      blocks.push(taken[0]);
      i = taken[1];
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) blocks.push({ kind: "heading", level: heading[1].length, text: heading[2] });
    else if (line.trim()) blocks.push({ kind: "para", text: line });
  }
  return blocks;
}
