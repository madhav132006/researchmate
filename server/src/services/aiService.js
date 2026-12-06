import {
  extractKeywordsFallback,
  generateLiteratureReviewFallback,
  generateNoteFallback,
  identifyGapsFallback,
  summarizePaperFallback,
} from './nlpFallback.js';

const GEMINI_DEFAULT_MODEL = 'gemini-2.5-flash';
const GEMINI_FALLBACK_MODELS = ['gemini-2.5-flash-lite', 'gemini-2.0-flash'];

function resolveProviderConfig(override = {}) {
  const geminiKey =
    override.provider === 'gemini' && override.apiKey
      ? override.apiKey
      : override.apiKey && !override.provider
        ? override.apiKey
        : process.env.GEMINI_API_KEY?.trim();

  const openaiKey =
    override.provider === 'openai' && override.apiKey
      ? override.apiKey
      : process.env.OPENAI_API_KEY?.trim();

  const requestedProvider = (override.provider || process.env.AI_PROVIDER || 'auto').toLowerCase();

  if (requestedProvider === 'gemini' && geminiKey) {
    return {
      provider: 'gemini',
      apiKey: geminiKey,
      model: override.model || process.env.GEMINI_MODEL || GEMINI_DEFAULT_MODEL,
    };
  }
  if (requestedProvider === 'openai' && openaiKey) {
    return {
      provider: 'openai',
      apiKey: openaiKey,
      model: override.model || process.env.OPENAI_MODEL || 'gpt-4o-mini',
      baseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    };
  }
  if (requestedProvider === 'auto') {
    if (geminiKey) {
      return {
        provider: 'gemini',
        apiKey: geminiKey,
        model: override.model || process.env.GEMINI_MODEL || GEMINI_DEFAULT_MODEL,
      };
    }
    if (openaiKey) {
      return {
        provider: 'openai',
        apiKey: openaiKey,
        model: override.model || process.env.OPENAI_MODEL || 'gpt-4o-mini',
        baseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
      };
    }
  }

  return { provider: 'nlp-extractive', apiKey: '', model: 'local-nlp-v1' };
}

function parseJsonResponse(rawText) {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

async function callLLMJson({ systemPrompt, userPrompt, config }) {
  if (config.provider === 'gemini') {
    const candidateModels = [...new Set([config.model, GEMINI_DEFAULT_MODEL, ...GEMINI_FALLBACK_MODELS])];
    let lastErr = null;

    for (const modelName of candidateModels) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        modelName
      )}:generateContent?key=${encodeURIComponent(config.apiKey)}`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        return parseJsonResponse(text);
      }

      const errText = await res.text();
      lastErr = new Error(`Gemini API error (${res.status}): ${errText.slice(0, 200)}`);
      if (![404, 429, 503].includes(res.status)) break;
    }

    throw lastErr;
  }

  if (config.provider === 'openai') {
    const endpoint = `${config.baseUrl.replace(/\/$/, '')}/chat/completions`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 200)}`);
    }

    const data = await res.json();
    const text = data.choices?.[0]?.message?.content || '';
    return parseJsonResponse(text);
  }

  throw new Error('No external LLM configured');
}

function buildPaperContext(paper) {
  const { sections, cleanedText } = paper;
  const parts = [`Title: ${paper.title}`];
  if (sections?.abstract) parts.push(`Abstract:\n${sections.abstract}`);
  if (sections?.introduction) parts.push(`Introduction:\n${sections.introduction.slice(0, 3500)}`);
  if (sections?.methodology) parts.push(`Methodology:\n${sections.methodology.slice(0, 4000)}`);
  if (sections?.results) parts.push(`Results:\n${sections.results.slice(0, 3500)}`);
  if (sections?.limitations) parts.push(`Limitations:\n${sections.limitations.slice(0, 2500)}`);
  if (sections?.conclusion) parts.push(`Conclusion:\n${sections.conclusion.slice(0, 2500)}`);

  if (parts.length <= 2) {
    parts.push(`Document Excerpt:\n${cleanedText.slice(0, 14000)}`);
  }
  return parts.join('\n\n');
}

export function getActiveAIStatus(override = {}) {
  const cfg = resolveProviderConfig(override);
  return {
    provider: cfg.provider,
    model: cfg.model,
    externalLlmEnabled: cfg.provider !== 'nlp-extractive',
  };
}

export async function runSummarization(paper, override = {}) {
  const start = Date.now();
  const cfg = resolveProviderConfig(override);

  if (cfg.provider !== 'nlp-extractive') {
    try {
      const result = await callLLMJson({
        config: cfg,
        systemPrompt:
          'You are ResearchMate, an academic research assistant. Produce strictly source-grounded, concise scholarly summaries without inventing facts or citations. Return JSON with keys: overview, objective, methodology, keyFindings, limitations, conclusion.',
        userPrompt: `Summarize the following research manuscript into structured JSON fields (overview, objective, methodology, keyFindings, limitations, conclusion):\n\n${buildPaperContext(paper)}`,
      });
      return {
        ...result,
        provider: `${cfg.provider}:${cfg.model}`,
        processingMs: Date.now() - start,
      };
    } catch (err) {
      console.warn('[AI] Summarization LLM fallback triggered:', err.message);
    }
  }

  const fallback = summarizePaperFallback(paper);
  return {
    ...fallback,
    provider: 'nlp-extractive:local',
    processingMs: Date.now() - start,
  };
}

export async function runInsightExtraction(paper, override = {}) {
  const start = Date.now();
  const cfg = resolveProviderConfig(override);

  if (cfg.provider !== 'nlp-extractive') {
    try {
      const result = await callLLMJson({
        config: cfg,
        systemPrompt:
          'You are ResearchMate. Extract high-salience academic keywords, datasets/metrics, core empirical takeaways, and topic tags strictly from the provided text. Return JSON: { "keywords": string[], "datasetsOrMetrics": string[], "takeaways": string[], "topicTags": string[] }.',
        userPrompt: `Extract key insights and keywords from:\n\n${buildPaperContext(paper)}`,
      });
      return {
        keywords: Array.isArray(result.keywords) ? result.keywords : [],
        datasetsOrMetrics: Array.isArray(result.datasetsOrMetrics) ? result.datasetsOrMetrics : [],
        takeaways: Array.isArray(result.takeaways) ? result.takeaways : [],
        topicTags: Array.isArray(result.topicTags) ? result.topicTags : [],
        provider: `${cfg.provider}:${cfg.model}`,
        processingMs: Date.now() - start,
      };
    } catch (err) {
      console.warn('[AI] Insights LLM fallback triggered:', err.message);
    }
  }

  const fallback = extractKeywordsFallback(paper);
  return {
    ...fallback,
    provider: 'nlp-extractive:local',
    processingMs: Date.now() - start,
  };
}

export async function runGapIdentification(paper, override = {}) {
  const start = Date.now();
  const cfg = resolveProviderConfig(override);

  if (cfg.provider !== 'nlp-extractive') {
    try {
      const result = await callLLMJson({
        config: cfg,
        systemPrompt:
          'You are ResearchMate. Identify exploratory research gaps grounded in the paper limitations and future work. Do not claim a topic has never been studied globally. Return JSON: { "gaps": [{ "title": string, "description": string, "evidenceFromPaper": string, "suggestedDirection": string }] }.',
        userPrompt: `Identify 3-4 exploratory research gaps and follow-up directions from:\n\n${buildPaperContext(paper)}`,
      });
      return {
        gaps: Array.isArray(result.gaps) ? result.gaps : [],
        disclaimer:
          'Exploratory AI suggestions bounded by uploaded document content. Verify against original paper and wider scholarly literature.',
        provider: `${cfg.provider}:${cfg.model}`,
        processingMs: Date.now() - start,
      };
    } catch (err) {
      console.warn('[AI] Gap detection LLM fallback triggered:', err.message);
    }
  }

  const fallback = identifyGapsFallback(paper);
  return {
    ...fallback,
    provider: 'nlp-extractive:local',
    processingMs: Date.now() - start,
  };
}

export async function runLiteratureReview(papers, title, override = {}) {
  const start = Date.now();
  const cfg = resolveProviderConfig(override);

  if (cfg.provider !== 'nlp-extractive') {
    try {
      const corpus = papers
        .map(
          (p, i) =>
            `[Paper ${i + 1}] Title: ${p.title} (${p.year || 'n.d.'})\nSummary: ${
              p.summary?.overview || p.sections?.abstract || p.cleanedText.slice(0, 2500)
            }\nMethodology: ${p.summary?.methodology || p.sections?.methodology?.slice(0, 1200) || 'N/A'}\nFindings: ${
              p.summary?.keyFindings || p.sections?.results?.slice(0, 1200) || 'N/A'
            }\nLimitations: ${p.summary?.limitations || p.sections?.limitations?.slice(0, 800) || 'N/A'}`
        )
        .join('\n\n---\n\n');

      const result = await callLLMJson({
        config: cfg,
        systemPrompt:
          'You are ResearchMate. Synthesize multiple academic papers into a structured literature review grounded strictly in the provided texts. Return JSON: { "title": string, "narrative": string (Markdown), "thematicClusters": string[], "comparisonMatrix": [{ "paperTitle": string, "focus": string, "methodology": string, "keyOutcome": string, "limitations": string }], "crossPaperGaps": string[] }.',
        userPrompt: `Synthesize a structured Literature Review titled "${title}" across these papers:\n\n${corpus}`,
      });

      return {
        title: result.title || title,
        narrative: result.narrative || '',
        thematicClusters: Array.isArray(result.thematicClusters) ? result.thematicClusters : [],
        comparisonMatrix: Array.isArray(result.comparisonMatrix) ? result.comparisonMatrix : [],
        crossPaperGaps: Array.isArray(result.crossPaperGaps) ? result.crossPaperGaps : [],
        provider: `${cfg.provider}:${cfg.model}`,
        processingMs: Date.now() - start,
      };
    } catch (err) {
      console.warn('[AI] Lit review LLM fallback triggered:', err.message);
    }
  }

  const fallback = generateLiteratureReviewFallback(papers, title);
  return {
    ...fallback,
    provider: 'nlp-extractive:local',
    processingMs: Date.now() - start,
  };
}

export async function runNoteOrDraftGeneration({ topic, paper, kind, draftType, instructions }, override = {}) {
  const start = Date.now();
  const cfg = resolveProviderConfig(override);

  if (cfg.provider !== 'nlp-extractive') {
    try {
      const context = paper ? buildPaperContext(paper) : 'General research project context.';
      const result = await callLLMJson({
        config: cfg,
        systemPrompt:
          'You are ResearchMate. Generate clear, well-structured academic notes or drafting content in Markdown, strictly grounded in the source text and reminding users to verify citations. Return JSON: { "title": string, "content": string }.',
        userPrompt: `Task: ${kind === 'academic-draft' ? `Academic Draft (${draftType || 'Background'})` : 'Topic-Wise Structured Notes'}\nTopic: ${topic}\nAdditional Instructions: ${instructions || 'None'}\n\nSource Context:\n${context}`,
      });
      return {
        title: result.title || `${topic}`,
        content: result.content || '',
        provider: `${cfg.provider}:${cfg.model}`,
        processingMs: Date.now() - start,
      };
    } catch (err) {
      console.warn('[AI] Note/draft LLM fallback triggered:', err.message);
    }
  }

  const content = generateNoteFallback({ topic, paper, kind, draftType });
  return {
    title: kind === 'academic-draft' ? `${draftType || 'Draft'}: ${topic}` : `Notes: ${topic}`,
    content,
    provider: 'nlp-extractive:local',
    processingMs: Date.now() - start,
  };
}
