import { CommandLineIcon } from "@heroicons/react/24/outline";

/** Terminal transcript of the sweep. Purely a narration of the fixture run. */
export const SweepConsole = ({ lines, scanning }: { lines: string[]; scanning: boolean }) => (
  <div className="rounded-lg border border-border bg-background/70 p-3">
    <div className="mb-2 flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-muted-foreground">
      <CommandLineIcon className="h-3.5 w-3.5" />
      discovery-worker · stdout
    </div>
    <div className="max-h-52 overflow-auto font-mono text-xs leading-relaxed text-muted-foreground">
      {lines.length === 0 && !scanning && <div>&gt; idle — no sweep run in this session</div>}
      {lines.map((line, index) => (
        <div key={`${index}-${line}`}>
          <span className="text-primary">&gt;</span> {line}
        </div>
      ))}
      {scanning && (
        <div className="text-primary">
          &gt; <span className="animate-pulse">▌</span>
        </div>
      )}
    </div>
  </div>
);
