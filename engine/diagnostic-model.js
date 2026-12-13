/* Offline interpretation for the player-authored report. Ending rules never call the scorer. */
(function (root) {
  "use strict";
  const normalize = value => String(value ?? "").normalize("NFKC").toLocaleLowerCase("en")
    .replace(/[‐‑–—]/g, "-").replace(/[^\p{L}\p{N}]+/gu, "");
  const unknown = /^(?:미확인|미상|미확정|불명|누락|없음|없습니다|모름|unknown|none|undetermined|未確認|不明|なし)$/iu;
  const speculative = /가능성|배제할 수 없|의심|고려|감별|추정|\b(?:possible|suspected|differential|versus|vs)\b|疑い|鑑別|可能性/iu;
  const negated = /배제(?!할 수 없)|부정|(?:소견|가능성|근거)?\s*(?:없음|없다|없습니다|아님|아니다)|\b(?:no|not|without|ruled? out|exclude[ds]?|negative for)\b|否定|除外|ではない/iu;
  const levels = ["exact", "substantial", "partial", "broad"];
  const fieldNames = ["primary", "cause", "complications", "plan", "notes"];
  const limits = { primary: 150, cause: 150, complications: 200, plan: 650, notes: 1000 };

  function concept(id, ko, en, ja, synonyms = "", parent = null) {
    return { id, names: { ko, en, ja: ja || null }, aliases: synonyms.split("|").filter(Boolean), parent };
  }
  function subject(label, primary, { cause, complications, evidence = [] } = {}) {
    return { label, fields: { primary, cause, complications }, evidence };
  }
  function recognized(text, concepts) {
    const value = normalize(text);
    if (!value) return [];
    return Object.values(concepts).flatMap(entry => {
      const aliases = [...Object.values(entry.names), ...entry.aliases].filter(Boolean);
      return aliases.flatMap(name => {
        const needle = normalize(name);
        if (needle === value || (needle.length > 2 && value.includes(needle) &&
            (!/^[a-z0-9]+$/.test(needle) || needle.length >= 6 || new RegExp("\\b" + needle + "\\b","i").test(text)))) {
          return [{ id: entry.id, length: needle.length }];
        }
        return [];
      });
    }).sort((a, b) => b.length - a.length);
  }
  function match(text, policy, concepts) {
    if (!policy) return text && !unknown.test(normalize(text)) ? { status: "deferred" } : { status: "unconfirmed" };
    if (!text || unknown.test(normalize(text))) return { status: "unconfirmed" };
    const statement = String(text).normalize("NFKC");
    const clinicalPhrase = statement.includes("배제하고") ? statement :
      statement.replace(/^.*?(?:에 의한|으로 인한|로 인한)\s+/, "").replace(/\s+(?:due to|secondary to)\s+.+$/i,"");
    const clauses = clinicalPhrase.split(/[\n。;；!?]|\.(?=\s|$)|\s+(?:하지만|그러나|대신|but|instead)\s+|[，,]|(?<=을|를)\s*배제하고\s*/u);
    // Keep the negated object with its verb when a statement makes an explicit alternative diagnosis.
    if (/배제하고/.test(text)) return { status: "deferred" };
    const hits = new Map();
    let ambiguous = false;
    for (const clause of clauses) {
      const choices = recognized(clause, concepts);
      if (!choices.length) continue;
      if (negated.test(clause) || speculative.test(clause) || /(?:\/|또는|\bor\b|または)/iu.test(clause)) {
        ambiguous = true;
        continue;
      }
      const largest = choices[0].length;
      for (const candidate of choices.filter(item => item.length === largest)) hits.set(candidate.id, candidate.length);
    }
    if (hits.size > 1 || (ambiguous && !hits.size)) return { status: "deferred" };
    const hit = hits.keys().next().value;
    if (hit) {
      const status = levels.find(level => policy[level]?.includes(hit));
      return { status: status ?? "mismatch", concept: hit };
    }
    // Only explicit, per-case spelling variants are allowed. Longer prose is held for review.
    return { status: /\s|[\p{P}]/u.test(text.trim()) ? "deferred" : "mismatch" };
  }

  function cleanDraft(initial, count) {
    const validPoint = point => Array.isArray(point) && point.length === 2 && point.every(n => Number.isFinite(n) && n >= 0 && n <= 1);
    const signature = Array.isArray(initial?.signature) ? initial.signature.slice(0, 18).flatMap(stroke => {
      const points = Array.isArray(stroke) ? stroke.slice(0, 120).filter(validPoint) : [];
      return points.length ? [points] : [];
    }) : [];
    const subjects = Array.from({ length: count }, (_, index) => {
      const source = initial?.subjects?.[index];
      return {
        ...Object.fromEntries(fieldNames.map(key => [key, typeof source?.[key] === "string" ? source[key].slice(0, limits[key]) : ""])),
        confidence: [1, 2, 3, 4, 5].includes(source?.confidence) ? source.confidence : 3,
        evidence: Array.isArray(source?.evidence) ? [...new Set(source.evidence.filter(key => /^(clue|report|record)-\d+$/.test(key)))].slice(0, 40) : []
      };
    });
    return { subjects, signature };
  }
  function validSignature(signature) {
    return signature.some(stroke => stroke.some(([x, y]) => Math.hypot(x - stroke[0][0], y - stroke[0][1]) > 0.035));
  }
  function evaluate(caseId, draft, evidence, data) {
    const criteria = data?.cases?.[caseId];
    if (!criteria) return null;
    return criteria.map((patient, index) => {
      const answer = draft.subjects[index];
      const fields = Object.fromEntries(Object.entries(patient.fields).map(([key, policy]) => {
        const expected = policy?.exact?.map(id => data.concepts[id]?.names.ko).filter(Boolean) ?? [];
        return [key, { ...match(answer[key], policy, data.concepts), expected }];
      }));
      const materials = evidence.filter(item => answer.evidence.includes(item.id));
      const achieved = patient.evidence.filter(pattern => materials.some(item => new RegExp(pattern, "iu").test(item.title)));
      return { label: patient.label, fields,
        specificity: ({exact:"specific",substantial:"related",partial:"related",broad:"general"})[fields.primary.status] ?? "unknown",
        completeness: Object.entries(patient.fields).filter(([key, policy]) => policy && ["exact","substantial"].includes(fields[key].status)).length,
        required: Object.values(patient.fields).filter(Boolean).length,
        evidence: { attached: materials.length, relevant: achieved.length, required: patient.evidence.length } };
    });
  }
  const api = { concept, subject, normalize, match, cleanDraft, validSignature, evaluate, limits };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.UGDiagnosticModel = api;
})(globalThis);
