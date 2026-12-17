// Skill matching in plain JS. Same maths as ai-service/asv_ai/matching.py; used as a fallback when the
// AI service is down and for HR candidate filtering. RULE-BASED set overlap.
function skillMatch(required, verified, supported = []) {
  const req = [...new Set(required || [])];
  const v = new Set(verified || []);
  const s = new Set((supported || []).filter((x) => !v.has(x)));
  const matchedVerified = req.filter((r) => v.has(r));
  const matchedSupported = req.filter((r) => s.has(r));
  const n = req.length;
  const pct = (x) => (n ? Math.round((1000 * x) / n) / 10 : 0);
  return {
    verified_match_pct: pct(matchedVerified.length),
    evidence_match_pct: pct(matchedVerified.length + matchedSupported.length),
    matched_verified: matchedVerified,
    matched_supported_only: matchedSupported,
    missing_skills: req.filter((r) => !v.has(r)),
  };
}

function skillSetsFromPassport(passport) {
  const verified = passport.skills.filter((s) => s.status === 'verified').map((s) => s.skill);
  const supported = passport.skills.filter((s) => s.status === 'supported').map((s) => s.skill);
  return { verified, supported };
}

function rankJobs(jobs, verified, supported) {
  return jobs
    .map((j) => ({ job_id: String(j.id), title: j.title, ...skillMatch(j.required_skills, verified, supported),
      semantic_similarity: null, semantic_method: 'not-computed (node fallback)' }))
    .sort((a, b) => b.verified_match_pct - a.verified_match_pct || b.evidence_match_pct - a.evidence_match_pct)
    .map((r, i) => ({ ...r, rank: i + 1 }));
}

module.exports = { skillMatch, skillSetsFromPassport, rankJobs };
