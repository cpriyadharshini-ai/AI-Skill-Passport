// Pure helper (no database): turns seed/questions.js into documents with shuffled option order.
const questionBank = require('./questions');

function buildQuestions() {
  const out = [];
  Object.entries(questionBank).forEach(([skill, list], si) => {
    list.forEach(([text, correct, ...wrong], qi) => {
      const options = [correct, ...wrong];
      const shift = (si + qi) % 4; // deterministic rotation so the right answer is not always option A
      const rotated = options.map((_, i) => options[(i + 4 - shift) % 4]);
      out.push({ skill, text, options: rotated, correctIndex: rotated.indexOf(correct) });
    });
  });
  return out;
}

module.exports = { buildQuestions };
