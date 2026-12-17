// Assessment scoring and strong/weak skill analysis (RULE-BASED thresholds, no ML).
const THRESHOLDS = { strong: 70, developing: 50 };
const QUESTIONS_PER_TEST = 5;

function levelFor(score) {
  if (score >= THRESHOLDS.strong) return 'strong';
  if (score >= THRESHOLDS.developing) return 'developing';
  return 'weak';
}

/**
 * questions: [{ _id, correctIndex }]  answers: [{ questionId, selected }]
 * Unanswered / invalid selections count as wrong. Throws on unknown or duplicate question ids.
 */
function gradeAttempt(questions, answers) {
  const byId = new Map(questions.map((q) => [String(q._id), q]));
  const seen = new Set();
  const graded = [];
  for (const a of answers) {
    const id = String(a.questionId);
    if (!byId.has(id)) throw new Error('Answer refers to a question that is not part of this skill test.');
    if (seen.has(id)) throw new Error('Duplicate answers for the same question.');
    seen.add(id);
    const q = byId.get(id);
    const isCorrect = Number.isInteger(a.selected) && a.selected === q.correctIndex;
    graded.push({ question: q._id, selected: Number.isInteger(a.selected) ? a.selected : null, isCorrect });
  }
  const total = graded.length;
  const correct = graded.filter((g) => g.isCorrect).length;
  const score = total ? Math.round((correct / total) * 100) : 0;
  return { correct, total, score, level: levelFor(score), answers: graded };
}

module.exports = { THRESHOLDS, QUESTIONS_PER_TEST, levelFor, gradeAttempt };
