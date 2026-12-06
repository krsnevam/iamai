export type Change = { concept_id: string; name: string; before: number; after: number; mastered: boolean; newly_mastered: boolean };
export type RubricPoint = { point: string; met: boolean; feedback: string };
export type Grade = { points: RubricPoint[]; score: number; passed: boolean; overall: string; grader: string };
export type ConceptLite = { id: string; name: string; p: number; mastered: boolean };
export type Citation = { n: number; label: string; href: string | null; text: string; kind: string };
export type ChatMsg = { id?: number; role: string; content: string; citations: Citation[]; engine: string };
export type Readiness = {
  state: "ready" | "close" | "not_yet"; label: string; gap: number; fit?: number;
  required?: (ConceptLite & { module_id: string | null; layer: string })[];
  path?: { id: string; name: string; module_id: string | null; layer: string; required: boolean }[];
};
export type Staleness = { stale: boolean; reasons: string[] };
export type ProblemSummary = {
  id: string; name: string; definition: string; category: string; area: string; status: string; status_label: string;
  label: "known" | "believed" | "unknown"; importance: number; neglectedness: number; tractability: number; accessibility: number;
  compute: string; tracks: string[]; origin: string; evidence: number; unreviewed: number; sources: number; low_evidence: boolean;
  results_last_90d: number; last_reviewed_by: string | null; last_reviewed_at: string | null; staleness: Staleness; readiness?: Readiness;
};
export type Plan = {
  problem_id: string; problem_name: string; template: string; template_label: string; title: string; goal: string; method: string[]; expected_hours: number; weeks: number;
  result_criterion: string; compute: string; needs_code: boolean; drafted_by: string;
  anchor: { claim_id: number; text: string; source: string; href: string; year: number | null } | null;
};
export type Writeup = { summary: string; known: string; believed: string; unknown: string };
export type Check = { ok: boolean; text: string; fix: string };
export type CheckedProject = {
  title: string; template: string; problem: { id: string; name: string; definition: string }; plan: Plan;
  /** A starter script to run on your own computer (empty for projects that need no code). */
  starter: string; prediction: string; results: string; writeup: Writeup; checklist: Check[]; missing: string[];
};
