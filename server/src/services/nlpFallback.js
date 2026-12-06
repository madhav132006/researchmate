const STOPWORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'are', 'was', 'were', 'have', 'has',
  'had', 'not', 'but', 'can', 'will', 'all', 'use', 'used', 'using', 'such', 'these', 'those',
  'their', 'they', 'them', 'its', 'into', 'than', 'then', 'also', 'more', 'most', 'other',
  'which', 'when', 'where', 'who', 'how', 'what', 'while', 'between', 'through', 'across',
  'each', 'both', 'some', 'many', 'one', 'two', 'three', 'based', 'approach', 'paper',
  'study', 'research', 'system', 'model', 'models', 'method', 'methods', 'results', 'data',
  'work', 'however', 'therefore', 'thus', 'may', 'could', 'should', 'would', 'been', 'being',
  'about', 'over', 'under', 'only', 'well', 'such', 'shown', 'show', 'present', 'proposed',
  'section', 'table', 'figure', 'et', 'al', 'our', 'we', 'you', 'your', 'within', 'without',
]);

function splitSentences(text = '') {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 35 && s.length < 480);
}

function getWordFrequencies(text = '') {
  const freq = new Map();
  const tokens = text.toLowerCase().match(/[a-z][a-z0-9-]{2,}/g) || [];
  for (const token of tokens) {
    if (STOPWORDS.has(token) || /^\d+$/.test(token)) continue;
    freq.set(token, (freq.get(token) || 0) + 1);
  }
  return freq;
}

function topSentences(text, count = 3, biasTerms = []) {
  const sentences = splitSentences(text);
  if (sentences.length === 0) return [];
  const freq = getWordFrequencies(text);

  const scored = sentences.map((sentence, idx) => {
    const words = sentence.toLowerCase().match(/[a-z][a-z0-9-]{2,}/g) || [];
    let score = words.reduce((sum, w) => sum + (freq.get(w) || 0), 0) / Math.max(8, words.length);
    for (const term of biasTerms) {
      if (sentence.toLowerCase().includes(term)) score += 4;
    }
    if (idx < 3) score += 1.5;
    return { sentence, score, idx };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .sort((a, b) => a.idx - b.idx)
    .map((s) => s.sentence);
}

export function extractKeywordsFallback(paper) {
  const source = [
    paper.title,
    paper.sections?.abstract,
    paper.sections?.introduction,
    paper.sections?.methodology,
    paper.cleanedText?.slice(0, 12000),
  ]
    .filter(Boolean)
    .join(' ');

  const freq = getWordFrequencies(source);
  const topTerms = [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([word]) => word.replace(/(^|\s)\S/g, (c) => c.toUpperCase()));

  // Detect common academic metrics/datasets/abbreviations
  const acronymMatches = source.match(/\b[A-Z]{2,}[A-Za-z0-9-]*\b/g) || [];
  const ignoredAcronyms = new Set(['PDF', 'THE', 'AND', 'FOR', 'WITH', 'FROM', 'TABLE', 'FIG', 'II', 'III', 'IV', 'VI']);
  const datasetsOrMetrics = [...new Set(acronymMatches.filter((a) => !ignoredAcronyms.has(a)))].slice(0, 8);

  const takeaways = topSentences(
    paper.sections?.results || paper.sections?.abstract || paper.cleanedText.slice(0, 8000),
    4,
    ['demonstrat', 'achiev', 'improv', 'outperform', 'significan', 'reduc', 'propos', 'evaluat']
  );

  return {
    keywords: topTerms.slice(0, 10),
    datasetsOrMetrics,
    takeaways: takeaways.length
      ? takeaways
      : ['Review extracted methodology and empirical sections to confirm primary takeaways.'],
    topicTags: topTerms.slice(0, 5),
  };
}

export function summarizePaperFallback(paper) {
  const { sections, cleanedText } = paper;
  const fallbackPool = cleanedText.slice(0, 12000);

  const overview =
    topSentences(sections?.abstract || fallbackPool, 3).join(' ') ||
    fallbackPool.slice(0, 400);

  const objective =
    topSentences(sections?.introduction || sections?.abstract || fallbackPool, 2, [
      'aim',
      'objectiv',
      'propos',
      'address',
      'investig',
      'design',
    ]).join(' ') || 'Addresses domain-specific challenges identified in the uploaded manuscript.';

  const methodology =
    topSentences(sections?.methodology || fallbackPool, 3, [
      'architect',
      'pipeline',
      'algorithm',
      'framework',
      'model',
      'dataset',
      'train',
    ]).join(' ') || 'See the Methodology section of the uploaded document for technical implementation details.';

  const keyFindings =
    topSentences(sections?.results || fallbackPool, 3, [
      'result',
      'accuracy',
      'evaluat',
      'perform',
      'reduc',
      'improv',
      'table',
    ]).join(' ') || 'Empirical outcomes are detailed in the evaluation portion of the paper.';

  const limitations =
    topSentences(sections?.limitations || sections?.conclusion || fallbackPool, 2, [
      'limit',
      'challeng',
      'bound',
      'however',
      'future',
      'require',
    ]).join(' ') || 'Specific operational boundaries should be checked directly in the source manuscript.';

  const conclusion =
    topSentences(sections?.conclusion || cleanedText.slice(-6000), 2, [
      'conclu',
      'summar',
      'future',
      'contribution',
    ]).join(' ') || 'Concludes with directions for extending the proposed approach.';

  return {
    overview,
    objective,
    methodology,
    keyFindings,
    limitations,
    conclusion,
  };
}

export function identifyGapsFallback(paper) {
  const pool = [
    paper.sections?.limitations,
    paper.sections?.conclusion,
    paper.sections?.results,
    paper.cleanedText.slice(-8000),
  ]
    .filter(Boolean)
    .join(' ');

  const candidateSentences = topSentences(pool, 6, [
    'limit',
    'future',
    'challenge',
    'remain',
    'lack',
    'however',
    'extend',
    'scalab',
    'generaliz',
    'evaluat',
  ]);

  const gaps = candidateSentences.slice(0, 3).map((sentence, index) => ({
    title: `Exploratory Gap ${index + 1}: ${sentence.split(/\s+/).slice(0, 6).join(' ').replace(/[^a-zA-Z0-9\s-]/g, '')}...`,
    description: `Based on the uploaded manuscript, further investigation may address: ${sentence}`,
    evidenceFromPaper: sentence,
    suggestedDirection:
      'Design a controlled follow-up study with broader baselines, larger evaluation benchmarks, or cross-domain validation.',
  }));

  if (gaps.length === 0) {
    gaps.push({
      title: 'Cross-Dataset Generalizability & Quantitative Benchmarking',
      description:
        'The extracted text does not isolate explicit limitation clauses; further comparative benchmarking across external datasets is recommended.',
      evidenceFromPaper: paper.title,
      suggestedDirection: 'Evaluate the proposed methodology across diverse benchmarks and ablation settings.',
    });
  }

  return {
    gaps,
    disclaimer:
      'Exploratory AI suggestions bounded by uploaded document content. Verify against original paper and wider scholarly literature.',
  };
}

export function generateLiteratureReviewFallback(papers, topicTitle = 'Synthesized Literature Review') {
  const comparisonMatrix = papers.map((p) => ({
    paperTitle: p.title,
    focus: (p.insights?.keywords || []).slice(0, 3).join(', ') || 'Core Study Domain',
    methodology: p.summary?.methodology?.slice(0, 180) || p.sections?.methodology?.slice(0, 180) || 'Methodological approach extracted from paper.',
    keyOutcome: p.summary?.keyFindings?.slice(0, 180) || p.sections?.results?.slice(0, 180) || 'Reported findings in manuscript.',
    limitations: p.summary?.limitations?.slice(0, 150) || 'Requires external cross-validation.',
  }));

  const allKeywords = papers.flatMap((p) => p.insights?.keywords || []);
  const clusterCounts = new Map();
  for (const kw of allKeywords) {
    clusterCounts.set(kw, (clusterCounts.get(kw) || 0) + 1);
  }
  const thematicClusters = [...clusterCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([k]) => k);

  const paperParagraphs = papers
    .map(
      (p, i) =>
        `[${i + 1}] **${p.title}** (${p.year || 'n.d.'}): ${
          p.summary?.overview || topSentences(p.cleanedText.slice(0, 5000), 2).join(' ')
        }`
    )
    .join('\n\n');

  const narrative = `### ${topicTitle}\n\nThis literature synthesis examines **${papers.length}** uploaded research manuscript(s)${
    thematicClusters.length ? ` centered around key themes: *${thematicClusters.join(', ')}*` : ''
  }.\n\n#### Comparative Overview\n${paperParagraphs}\n\n#### Synthesis & Convergent Observations\nAcross the reviewed studies, researchers emphasize methodological rigor, structured evaluation, and reproducibility. However, differences in dataset scope, evaluation metrics, and deployment assumptions highlight opportunities for unified benchmarking and transparent human-in-the-loop verification.`;

  const crossPaperGaps = [
    'Limited cross-study standardization of evaluation metrics and benchmark datasets across the reviewed papers.',
    'Need for broader empirical validation under real-world deployment constraints and edge-case inputs.',
    'Opportunity to unify fragmented research workflows into reproducible, source-verified synthesis pipelines.',
  ];

  return {
    title: topicTitle,
    narrative,
    thematicClusters,
    comparisonMatrix,
    crossPaperGaps,
  };
}

export function generateNoteFallback({ topic, paper, kind, draftType }) {
  const sourceText = paper
    ? paper.summary?.overview || topSentences(paper.cleanedText.slice(0, 6000), 3).join(' ')
    : 'Structured academic content prepared in ResearchMate workspace.';

  if (kind === 'academic-draft') {
    return `## ${draftType || 'Academic Draft'}: ${topic}\n\n### Context & Motivation\n${sourceText}\n\n### Key Analytical Points\n${
      paper?.insights?.takeaways?.length
        ? paper.insights.takeaways.map((t) => `- ${t}`).join('\n')
        : '- Synthesize primary arguments with explicit citations to original sources.\n- Highlight methodological trade-offs and empirical metrics.'
    }\n\n> *Verification Note: Review all claims, phrasing, and citations against original publications before academic submission.*`;
  }

  return `### Topic Note: ${topic}\n\n**Source:** ${paper ? paper.title : 'Project Workspace'}\n\n- **Core Concept:** ${sourceText}\n${
    paper?.insights?.keywords?.length
      ? `- **Key Terms:** ${paper.insights.keywords.slice(0, 6).join(', ')}\n`
      : ''
  }- **Follow-up Action:** Cross-check supporting figures, tables, and bibliographic references in the original manuscript.`;
}

export function buildCitations(paper) {
  const authors = paper.authors?.length ? paper.authors : ['Unknown Author'];
  const title = paper.title || 'Untitled Research Manuscript';
  const year = paper.year || 'n.d.';
  const venue = paper.venue || 'Academic Manuscript / Repository';
  const doiPart = paper.doi ? ` doi: ${paper.doi}.` : '';

  const ieeeAuthors =
    authors.length > 3 ? `${authors[0]} et al.` : authors.join(', ');
  const apaAuthors = authors.join(', ');
  const mlaAuthors = authors.length > 1 ? `${authors[0]}, et al.` : authors[0];
  const bibKey = `${(authors[0] || 'author').split(/\s+/).pop().toLowerCase().replace(/[^a-z]/g, '')}${year}`;

  return {
    ieee: `${ieeeAuthors}, "${title}," ${venue}, ${year}.${doiPart}`.trim(),
    apa: `${apaAuthors} (${year}). ${title}. ${venue}.${paper.doi ? ` https://doi.org/${paper.doi}` : ''}`.trim(),
    mla: `${mlaAuthors}. "${title}." ${venue}, ${year}.${paper.doi ? ` https://doi.org/${paper.doi}.` : ''}`.trim(),
    bibtex: `@article{${bibKey},\n  author  = {${authors.join(' and ')}},\n  title   = {${title}},\n  journal = {${venue}},\n  year    = {${year}}${paper.doi ? `,\n  doi     = {${paper.doi}}` : ''}\n}`,
  };
}
