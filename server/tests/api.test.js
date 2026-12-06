import test from 'node:test';
import assert from 'node:assert/strict';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { createApp } from '../src/index.js';

let server;
let baseUrl;
let token;
let projectId;
let paperId;

test.before(async () => {
  await connectDatabase();
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDatabase();
});

test('Health endpoint returns service status', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'ok');
  assert.equal(body.service, 'ResearchMate API');
});

test('Demo authentication seeds researcher workspace', async () => {
  const res = await fetch(`${baseUrl}/api/auth/demo`, { method: 'POST' });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.token);
  token = body.token;

  const projRes = await fetch(`${baseUrl}/api/projects`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(projRes.status, 200);
  const projData = await projRes.json();
  assert.ok(projData.projects.length >= 1);
  projectId = projData.projects[0]._id;
});

test('TC-1 & TC-2 & TC-3 & TC-5: Upload supported document, generate summary, keywords, and research gaps', async () => {
  const form = new FormData();
  const sampleTxt = `Attention Is All You Need
Abstract
The dominant sequence transduction models are based on complex recurrent or convolutional neural networks. We propose a new simple network architecture, the Transformer, based solely on attention mechanisms.
1. Introduction
Recurrent models inherently preclude parallelization within training examples. Attention mechanisms allow modeling dependencies regardless of distance.
2. Methodology
The Transformer uses stacked self-attention and point-wise, fully connected layers for both the encoder and decoder. Multi-head attention allows the model to jointly attend to information from different representation subspaces.
3. Results
On WMT 2014 English-to-German translation, the big Transformer model achieves 28.4 BLEU, outperforming previously reported ensembles at a fraction of the training cost.
4. Limitations and Future Work
Fixed context length and quadratic attention complexity remain challenges for very long documents. Future work should investigate local attention mechanisms for long-sequence inputs.`;

  form.append('file', new Blob([sampleTxt], { type: 'text/plain' }), 'transformer.txt');
  form.append('projectId', projectId);
  form.append('authors', 'Ashish Vaswani, Noam Shazeer');
  form.append('year', '2017');
  form.append('venue', 'NeurIPS');

  const res = await fetch(`${baseUrl}/api/papers/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });

  assert.equal(res.status, 201);
  const body = await res.json();
  const paper = body.paper;
  paperId = paper._id;

  assert.ok(paper.summary?.overview?.length > 20);
  assert.ok(paper.insights?.keywords?.length > 0);
  assert.ok(paper.researchGaps?.gaps?.length > 0);
  assert.ok(paper.citations?.ieee?.includes('2017'));
  assert.ok(paper.citations?.bibtex?.includes('@article'));
});

test('TC-6: Reject unsupported file format safely with clear message', async () => {
  const form = new FormData();
  form.append('file', new Blob(['binary'], { type: 'application/octet-stream' }), 'malware.exe');
  form.append('projectId', projectId);

  const res = await fetch(`${baseUrl}/api/papers/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });

  assert.equal(res.status, 400);
  const body = await res.json();
  assert.match(body.error, /Unsupported file format/i);
});

test('TC-4: Multi-paper literature review generation & human verification toggle', async () => {
  const papersRes = await fetch(`${baseUrl}/api/papers?projectId=${projectId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const { papers } = await papersRes.json();
  assert.ok(papers.length >= 2);

  const litRes = await fetch(`${baseUrl}/api/synthesis/literature-review`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      projectId,
      paperIds: papers.map((p) => p._id),
      title: 'Comparative LLM & Transformer Review',
    }),
  });

  assert.equal(litRes.status, 201);
  const litBody = await litRes.json();
  assert.ok(litBody.synthesis.narrative.length > 50);
  assert.equal(litBody.synthesis.comparisonMatrix.length, papers.length);

  const verifyRes = await fetch(`${baseUrl}/api/papers/${paperId}/verify`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ section: 'citations', verified: true, verificationNote: 'Checked against NeurIPS 2017.' }),
  });
  assert.equal(verifyRes.status, 200);
  const verifyData = await verifyRes.json();
  assert.equal(verifyData.paper.citations.verified, true);
});

test('Topic-wise note and academic draft creation', async () => {
  const noteRes = await fetch(`${baseUrl}/api/notes`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      projectId,
      paperId,
      topic: 'Attention Complexity',
      kind: 'academic-draft',
      draftType: 'Background Section',
      generate: true,
    }),
  });
  assert.equal(noteRes.status, 201);
  const { note } = await noteRes.json();
  assert.equal(note.kind, 'academic-draft');
  assert.ok(note.content.length > 30);
});
