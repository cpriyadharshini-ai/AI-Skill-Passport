// Public GitHub repository analysis. Uses only the public REST API (no private data).
// fetch is injectable so tests never touch the network.
const { HttpError } = require('./httpError');

const USERNAME_RE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const MAX_ANALYZED_REPOS = 8;

const LANGUAGE_SKILLS = {
  JavaScript: ['JavaScript'], TypeScript: ['TypeScript'], HTML: ['HTML'], CSS: ['CSS'], SCSS: ['CSS'],
  Python: ['Python'], 'Jupyter Notebook': ['Python'], Java: ['Java'], 'C++': ['C++'], 'C#': ['C#'],
  PHP: ['PHP'], Dockerfile: ['Docker'],
};

const KEYWORD_RULES = [
  { skill: 'React', topics: ['react', 'reactjs', 'react-js'], rx: /\breactjs\b|\breact\.js\b|\breact (app|components?|hooks?|router)\b|create-react-app/ },
  { skill: 'Node.js', topics: ['nodejs', 'node-js'], rx: /\bnode\.?js\b/ },
  { skill: 'Express.js', topics: ['express', 'expressjs'], rx: /\bexpress\.?js\b|\bexpress (server|app|api|router)\b/ },
  { skill: 'MongoDB', topics: ['mongodb', 'mongoose'], rx: /\bmongo(db|ose)\b/ },
  { skill: 'SQL', topics: ['sql', 'mysql', 'postgresql', 'postgres', 'sqlite'], rx: /\b(mysql|postgres(ql)?|sqlite)\b/ },
  { skill: 'Machine Learning', topics: ['machine-learning', 'scikit-learn', 'sklearn'], rx: /\b(scikit-learn|sklearn|machine[- ]learning|xgboost)\b/ },
  { skill: 'Deep Learning', topics: ['deep-learning', 'tensorflow', 'pytorch', 'keras', 'neural-network'], rx: /\b(tensorflow|pytorch|keras|deep[- ]learning|neural networks?)\b/ },
  { skill: 'Data Analysis', topics: ['pandas', 'numpy', 'data-analysis', 'data-science'], rx: /\b(pandas|numpy|matplotlib|data analysis)\b/ },
  { skill: 'NLP', topics: ['nlp', 'spacy', 'nltk', 'natural-language-processing'], rx: /\b(nlp|spacy|nltk|natural language processing)\b/ },
  { skill: 'Flask', topics: ['flask'], rx: /\bflask\b/ },
  { skill: 'Django', topics: ['django'], rx: /\bdjango\b/ },
  { skill: 'Spring Boot', topics: ['spring-boot', 'springboot'], rx: /\bspring ?boot\b/ },
  { skill: 'Hibernate', topics: ['hibernate'], rx: /\bhibernate\b/ },
  { skill: 'Docker', topics: ['docker', 'docker-compose'], rx: /\bdocker(file| compose)?\b/ },
  { skill: 'Kubernetes', topics: ['kubernetes', 'k8s'], rx: /\b(kubernetes|k8s|kubectl)\b/ },
  { skill: 'AWS', topics: ['aws', 'amazon-web-services'], rx: /\baws\b|\bamazon web services\b/ },
  { skill: 'Azure', topics: ['azure'], rx: /\bazure\b/ },
  { skill: 'Selenium', topics: ['selenium'], rx: /\bselenium\b/ },
  { skill: 'Tableau', topics: ['tableau'], rx: /\btableau\b/ },
  { skill: 'Power BI', topics: ['powerbi', 'power-bi'], rx: /\bpower ?bi\b/ },
  { skill: 'CSS', topics: ['css', 'tailwindcss', 'bootstrap', 'sass'], rx: /\b(css3?|tailwind(css)?|bootstrap|scss)\b/ },
  { skill: 'HTML', topics: ['html', 'html5'], rx: /\bhtml5?\b/ },
  { skill: 'JavaScript', topics: ['javascript'], rx: /\bjavascript\b/ },
];

function validateUsername(u) {
  if (typeof u !== 'string' || !USERNAME_RE.test(u.trim())) throw new HttpError(400, 'Enter a valid GitHub username (letters, numbers, single hyphens).');
  return u.trim();
}

async function ghGet(fetchImpl, path, { token, raw = false } = {}) {
  const headers = { Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'User-Agent': 'ai-skill-verification-system', 'X-GitHub-Api-Version': '2022-11-28' };
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetchImpl(`https://api.github.com${path}`, { headers });
  } catch (e) {
    throw new HttpError(502, 'Could not reach GitHub. Check your internet connection and try again.');
  }
  if (res.status === 403 || res.status === 429) {
    const remaining = res.headers && res.headers.get ? res.headers.get('x-ratelimit-remaining') : null;
    if (remaining === '0' || res.status === 429) {
      throw new HttpError(429, 'GitHub API rate limit reached. Wait about an hour, or set GITHUB_TOKEN in backend/.env for a higher limit.');
    }
  }
  return res;
}

function addEvidence(map, skill, repo, type, detail) {
  if (!map.has(skill)) map.set(skill, []);
  const list = map.get(skill);
  if (!list.some((e) => e.repo === repo && e.type === type)) list.push({ repo, type, detail });
}

function analyzeRepoSkills(map, repo, languages, readmeText) {
  const total = Object.values(languages).reduce((a, b) => a + b, 0) || 0;
  for (const [lang, bytes] of Object.entries(languages)) {
    const pct = total ? Math.round((bytes / total) * 100) : 0;
    for (const skill of LANGUAGE_SKILLS[lang] || []) {
      if (pct >= 10) addEvidence(map, skill, repo.name, 'language', `${lang} is ${pct}% of the code`);
    }
  }
  const topics = (repo.topics || []).map((t) => t.toLowerCase());
  const text = `${repo.description || ''}\n${readmeText || ''}`.toLowerCase();
  for (const rule of KEYWORD_RULES) {
    if (rule.topics.some((t) => topics.includes(t))) addEvidence(map, rule.skill, repo.name, 'topic', 'repository topic tag');
    else if (rule.rx.test(text)) addEvidence(map, rule.skill, repo.name, 'keyword', 'mentioned in description/README (weak evidence)');
  }
}

async function analyzeUser(usernameInput, { fetchImpl = fetch, token = '', now = new Date(), challenge = null } = {}) {
  const username = validateUsername(usernameInput);
  const opts = { token };
  const uRes = await ghGet(fetchImpl, `/users/${encodeURIComponent(username)}`, opts);
  if (uRes.status === 404) throw new HttpError(404, 'GitHub user not found.');
  if (!uRes.ok) throw new HttpError(502, `GitHub returned HTTP ${uRes.status}.`);
  const profile = await uRes.json();

  const rRes = await ghGet(fetchImpl, `/users/${encodeURIComponent(username)}/repos?per_page=100&sort=pushed&type=owner`, opts);
  if (!rRes.ok) throw new HttpError(502, `GitHub returned HTTP ${rRes.status} while listing repositories.`);
  const allRepos = await rRes.json();

  const warnings = [];
  const own = allRepos.filter((r) => !r.fork).sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at));
  if (!own.length) warnings.push('No original (non-fork) public repositories found.');

  const evidence = new Map();
  const langBytes = {};
  const analyzed = [];
  for (const repo of own.slice(0, MAX_ANALYZED_REPOS)) {
    let languages = {};
    let readmeText = '';
    try {
      const lr = await ghGet(fetchImpl, `/repos/${repo.full_name}/languages`, opts);
      if (lr.ok) languages = await lr.json();
    } catch (e) { if (e.status === 429) { warnings.push(e.message); break; } warnings.push(`Languages unavailable for ${repo.name}.`); }
    try {
      const rd = await ghGet(fetchImpl, `/repos/${repo.full_name}/readme`, { ...opts, raw: true });
      if (rd.ok) readmeText = (await rd.text()).slice(0, 20000);
    } catch (e) { if (e.status === 429) { warnings.push(e.message); } else warnings.push(`README unavailable for ${repo.name}.`); }
    for (const [l, b] of Object.entries(languages)) langBytes[l] = (langBytes[l] || 0) + b;
    analyzeRepoSkills(evidence, repo, languages, readmeText);
    analyzed.push({
      name: repo.name, url: repo.html_url, description: repo.description || '', language: repo.language || null,
      stars: repo.stargazers_count || 0, pushedAt: repo.pushed_at, topics: repo.topics || [],
      hasReadme: readmeText.length > 0, readmeChars: readmeText.length,
    });
  }

  const totalBytes = Object.values(langBytes).reduce((a, b) => a + b, 0);
  const languages = Object.entries(langBytes).sort((a, b) => b[1] - a[1]).slice(0, 8)
    .map(([name, bytes]) => ({ name, bytes, pct: totalBytes ? Math.round((bytes / totalBytes) * 1000) / 10 : 0 }));

  const day = 86400000;
  const recent90 = own.filter((r) => now - new Date(r.pushed_at) <= 90 * day).length;
  const recent365 = own.filter((r) => now - new Date(r.pushed_at) <= 365 * day).length;
  const activityLevel = recent90 > 0 ? 'active' : recent365 > 0 ? 'moderate' : 'inactive';

  return {
    username: profile.login,
    profileUrl: profile.html_url,
    ownershipVerified: Boolean(challenge && (profile.bio || '').includes(challenge)),
    profile: { name: profile.name, bio: profile.bio, followers: profile.followers, createdAt: profile.created_at },
    stats: {
      publicRepos: profile.public_repos, originalRepos: own.length, forkedRepos: allRepos.length - own.length,
      totalStars: own.reduce((a, r) => a + (r.stargazers_count || 0), 0),
      reposPushedLast90Days: recent90, reposPushedLastYear: recent365, activityLevel,
      lastPushedAt: own[0] ? own[0].pushed_at : null,
      readmeCoverage: analyzed.length ? `${analyzed.filter((r) => r.hasReadme).length}/${analyzed.length}` : '0/0',
    },
    languages,
    repos: analyzed,
    skillEvidence: [...evidence.entries()].map(([skill, sources]) => ({ skill, repoCount: new Set(sources.map((s) => s.repo)).size, sources: sources.slice(0, 6) })),
    analyzedRepoCount: analyzed.length,
    warnings,
    limitations: [
      'Only public repositories are analysed; at most the 8 most recently pushed original repositories are inspected in detail.',
      'Language and keyword evidence shows what a repository contains, not how well the owner understands it.',
      'Unless ownership is verified with the profile code, the username is only claimed by the student.',
    ],
    analyzedAt: now.toISOString(),
  };
}

module.exports = { analyzeUser, validateUsername, analyzeRepoSkills, USERNAME_RE };
