/**
 * Line diff with three lines of context, capped so a divergent README does not
 * flood the terminal. LCS table is fine at these sizes (hundreds of lines).
 */
export function diffLines(before: string, after: string, maxLines = 240): string {
  const a = before.split("\n");
  const b = after.split("\n");
  const n = a.length;
  const m = b.length;
  const table: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      table[i]![j] = a[i] === b[j] ? table[i + 1]![j + 1]! + 1 : Math.max(table[i + 1]![j]!, table[i]![j + 1]!);
    }
  }
  const ops: { kind: " " | "-" | "+"; text: string }[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      ops.push({ kind: " ", text: a[i]! });
      i += 1;
      j += 1;
    } else if (table[i + 1]![j]! >= table[i]![j + 1]!) {
      ops.push({ kind: "-", text: a[i]! });
      i += 1;
    } else {
      ops.push({ kind: "+", text: b[j]! });
      j += 1;
    }
  }
  while (i < n) ops.push({ kind: "-", text: a[i++]! });
  while (j < m) ops.push({ kind: "+", text: b[j++]! });

  const keep = new Set<number>();
  ops.forEach((op, index) => {
    if (op.kind === " ") return;
    for (let k = Math.max(0, index - 3); k <= Math.min(ops.length - 1, index + 3); k += 1) {
      keep.add(k);
    }
  });
  const out: string[] = [];
  let skipped = 0;
  let last = -2;
  for (let index = 0; index < ops.length; index += 1) {
    const op = ops[index]!;
    if (!keep.has(index)) {
      skipped += 1;
      continue;
    }
    if (skipped > 0 && last !== index - 1) out.push(`  … ${skipped} unchanged line(s)`);
    skipped = 0;
    out.push(`${op.kind}${op.text}`);
    last = index;
  }
  if (skipped > 0) out.push(`  … ${skipped} unchanged line(s)`);
  if (out.length > maxLines) {
    const extra = out.length - maxLines;
    out.length = maxLines;
    out.push(`  … ${extra} more diff line(s); use --diff to widen the cap`);
  }
  return out.join("\n");
}
