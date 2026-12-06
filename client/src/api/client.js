const API_BASE = import.meta.env.VITE_API_URL || '';

export function getStoredAiConfig() {
  try {
    return JSON.parse(localStorage.getItem('researchmate_ai') || '{}');
  } catch {
    return {};
  }
}

export function setStoredAiConfig(cfg) {
  localStorage.setItem('researchmate_ai', JSON.stringify(cfg));
}

export async function apiRequest(path, options = {}) {
  const token = localStorage.getItem('researchmate_token');
  const aiCfg = getStoredAiConfig();

  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (aiCfg.provider) headers['x-ai-provider'] = aiCfg.provider;
  if (aiCfg.apiKey) headers['x-ai-key'] = aiCfg.apiKey;
  if (aiCfg.model) headers['x-ai-model'] = aiCfg.model;

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}
