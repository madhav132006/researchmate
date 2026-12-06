/**
 * Queries OpenAlex (open scholarly index, no API key required) to fetch real
 * related academic paper recommendations and bibliographic verification records.
 */
export async function searchOpenAlexPapers(query, limit = 6) {
  const cleanQuery = (query || '').trim();
  if (!cleanQuery) return { source: 'none', results: [] };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const url = `https://api.openalex.org/works?search=${encodeURIComponent(
      cleanQuery
    )}&per-page=${limit}&sort=cited_by_count:desc`;

    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'ResearchMate/1.0 (Academic Research Assistant)' },
    });

    if (!res.ok) {
      throw new Error(`OpenAlex responded with ${res.status}`);
    }

    const data = await res.json();
    const results = (data.results || []).map((work) => ({
      id: work.id,
      title: work.display_name || work.title || 'Untitled Work',
      authors: (work.authorships || [])
        .slice(0, 4)
        .map((a) => a.author?.display_name)
        .filter(Boolean),
      year: work.publication_year ? String(work.publication_year) : '',
      venue: work.primary_location?.source?.display_name || 'OpenAlex Indexed Publication',
      doi: work.doi ? work.doi.replace(/^https?:\/\/doi\.org\//, '') : '',
      citedByCount: work.cited_by_count || 0,
      openAccessUrl: work.open_access?.oa_url || work.doi || work.id,
      concepts: (work.concepts || []).slice(0, 4).map((c) => c.display_name),
    }));

    return { source: 'openalex', results };
  } catch (err) {
    return {
      source: 'offline-fallback',
      warning: err.message,
      results: [
        {
          id: 'fallback-1',
          title: `Survey on ${cleanQuery}: Architectures, Benchmarks, and Open Challenges`,
          authors: ['Offline Scholarly Index Placeholder'],
          year: '2024',
          venue: 'Local Keyword Recommendation (Connect Internet for Live OpenAlex Results)',
          doi: '',
          citedByCount: 0,
          openAccessUrl: `https://scholar.google.com/scholar?q=${encodeURIComponent(cleanQuery)}`,
          concepts: cleanQuery.split(/\s+/).slice(0, 4),
        },
      ],
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function verifyCitationInCrossref({ doi, title }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const url = doi
      ? `https://api.crossref.org/works/${encodeURIComponent(doi)}`
      : `https://api.crossref.org/works?query.title=${encodeURIComponent(title || '')}&rows=1`;

    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'ResearchMate/1.0 (mailto:researchmate@example.edu)' },
    });

    if (!res.ok) throw new Error(`Crossref responded with ${res.status}`);
    const data = await res.json();
    const item = doi ? data.message : data.message?.items?.[0];
    if (!item) return { matched: false, message: 'No matching record found in Crossref.' };

    return {
      matched: true,
      record: {
        title: Array.isArray(item.title) ? item.title[0] : item.title || '',
        authors: (item.author || []).map((a) => `${a.given || ''} ${a.family || ''}`.trim()).filter(Boolean),
        year: String(item.published?.['date-parts']?.[0]?.[0] || item.created?.['date-parts']?.[0]?.[0] || ''),
        venue: Array.isArray(item['container-title']) ? item['container-title'][0] || '' : '',
        doi: item.DOI || '',
        url: item.URL || '',
      },
    };
  } catch (err) {
    return { matched: false, message: `Crossref lookup unavailable: ${err.message}` };
  } finally {
    clearTimeout(timer);
  }
}
