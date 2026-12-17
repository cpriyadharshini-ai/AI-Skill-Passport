// Digital Skill Passport builder (pure function, no database). Evidence types are kept SEPARATE:
//   self-declared | assessment | resume mention | repository evidence | officially verified certificate
// Skill status rules (RULE-BASED, transparent):
//   verified   = latest assessment >= 70
//   developing = latest assessment 50-69      weak = latest assessment < 50
//   supported  = no assessment, but repository evidence or an officially verified certificate exists
//   unverified = only claimed (self-declared / resume mention)
const LEGEND = [
  'Verified: passed the skill assessment (score 70+). Assessments are unproctored, so they are evidence, not certainty.',
  'Supported: repository or official-certificate evidence exists but the skill has not been assessed.',
  'Unverified: the skill is only claimed by the student (and/or mentioned in the resume).',
  'Certificates count only when an official issuer page confirmed them; an uploaded file is never proof.',
  'GitHub evidence shows repository content; it does not measure skill level.',
];

function uniq(a) { return [...new Set(a)]; }

function buildPassport({ user, role, latestAttempts = [], github = null, certificates = [], resume = null, now = new Date() }) {
  const attempts = new Map(latestAttempts.map((a) => [a.skill, a]));
  const roleSkills = role ? role.skills : [];
  const claimed = user.claimedSkills || [];
  const ghEvidence = new Map(((github && github.analysis && github.analysis.skillEvidence) || []).map((e) => [e.skill, e]));
  const resumeSkills = new Set(((resume && resume.result && resume.result.parsed && resume.result.parsed.skills) || []).map((s) => s.skill));
  const officialCerts = certificates.filter((c) => c.status === 'officially_verified');

  const universe = uniq([
    ...claimed, ...attempts.keys(), ...roleSkills.filter((s) => ghEvidence.has(s)),
    ...officialCerts.flatMap((c) => c.skills || []).filter((s) => roleSkills.includes(s) || claimed.includes(s)),
  ]);

  const skills = universe.map((skill) => {
    const att = attempts.get(skill) || null;
    const gh = ghEvidence.get(skill) || null;
    const certs = certificates.filter((c) => (c.skills || []).includes(skill))
      .map((c) => ({ id: c._id, title: c.title, status: c.status }));
    const certOfficial = certs.some((c) => c.status === 'officially_verified');
    let status; let reason;
    if (att) {
      status = att.level === 'strong' ? 'verified' : att.level;
      reason = `Assessment score ${att.score}% (${att.correct}/${att.total}).`;
    } else if (gh || certOfficial) {
      status = 'supported';
      reason = [gh && `${gh.repoCount} public repo(s) show it`, certOfficial && 'officially verified certificate'].filter(Boolean).join('; ') + '. Not yet assessed.';
    } else {
      status = 'unverified';
      reason = 'Only claimed by the student' + (resumeSkills.has(skill) ? ' and mentioned in the resume.' : '.');
    }
    return {
      skill, status, reason,
      evidence: {
        selfDeclared: claimed.includes(skill),
        assessment: att ? { score: att.score, level: att.level, correct: att.correct, total: att.total, takenAt: att.createdAt } : null,
        resumeMention: resumeSkills.has(skill),
        repository: gh ? { repoCount: gh.repoCount, sources: gh.sources } : null,
        certificates: certs,
      },
    };
  });

  const by = (s) => skills.filter((x) => x.status === s).map((x) => x.skill);
  const summary = { verified: by('verified'), developing: by('developing'), weak: by('weak'), supported: by('supported'), unverified: by('unverified') };
  const required = roleSkills;
  const roleFit = role ? {
    role: role.name, requiredSkills: required,
    verifiedCount: required.filter((s) => summary.verified.includes(s)).length,
    verifiedPct: required.length ? Math.round((1000 * required.filter((s) => summary.verified.includes(s)).length) / required.length) / 10 : 0,
    notYetAssessed: required.filter((s) => !attempts.has(s)),
  } : null;

  const r = resume && resume.result;
  return {
    student: { id: user._id, name: user.name, collegeName: user.collegeName, department: user.department, careerRole: user.careerRole },
    generatedAt: now.toISOString(),
    skills, summary, roleFit,
    github: github && github.analysis ? {
      username: github.analysis.username, profileUrl: github.analysis.profileUrl, ownershipVerified: Boolean(github.analysis.ownershipVerified),
      languages: (github.analysis.languages || []).slice(0, 6), stats: github.analysis.stats, analyzedAt: github.analysis.analyzedAt,
      warnings: github.analysis.warnings,
    } : null,
    certificates: certificates.map((c) => ({ id: c._id, title: c.title, providerId: c.providerId, status: c.status, detail: c.statusDetail, skills: c.skills, checkedAt: c.checkedAt })),
    resume: r ? {
      fileName: resume.fileName, analyzedAt: resume.updatedAt, atsScore: r.ats && r.ats.score, atsMethod: r.ats && r.ats.method,
      missingKeywords: r.ats && r.ats.missing_keywords, matchedKeywords: r.ats && r.ats.matched_keywords,
      sectionsFound: r.parsed && r.parsed.sections_found, skillCount: r.parsed && r.parsed.skills.length,
      projectsCount: r.parsed && r.parsed.projects_count, internshipMentioned: r.parsed && r.parsed.experience.internship_mentioned,
      predictedRole: r.role_classifier && r.role_classifier.trained ? r.role_classifier.predictions[0] : null,
    } : null,
    legend: LEGEND,
  };
}

module.exports = { buildPassport, LEGEND };
