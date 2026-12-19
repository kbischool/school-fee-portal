/** Suggestions only: words in the bank narration or label that also appear in a student's name. The owner still chooses. */
const STOP = new Set(['MR', 'MRS', 'MISS', 'MASTER', 'FEE', 'FEES', 'SCHOOL', 'THE', 'AND', 'FOR', 'FROM', 'PAYMENT', 'TRANSFER', 'NIP', 'BANK', 'BEING', 'PTA', 'TERM', 'OF', 'TO', 'ACCOUNT', 'INTER', 'FAMILY']);
const tokensOf = (t) => String(t || '').toUpperCase().split(/[^A-Z]+/).filter((w) => w.length >= 3 && !STOP.has(w));
export function suggestStudents(p, students, max = 3) {
  const pt = new Set(tokensOf(`${p.label} ${p.narration}`));
  if (!pt.size) return [];
  const scored = students.map((s) => {
    const nt = tokensOf(s.name); let score = 0; const hit = [];
    for (const w of nt) {
      if (pt.has(w)) { score += 1; hit.push(w); }
      else if (w.length >= 5 && [...pt].some((x) => x.length >= 5 && (x.startsWith(w) || w.startsWith(x)))) { score += 0.5; hit.push(w); }
    }
    return { s, score, hit };
  }).filter((x) => x.score >= 1).sort((a, b) => b.score - a.score || String(a.s.name).localeCompare(String(b.s.name)));
  return scored.slice(0, max);
}

