import React from 'react';

function renderInline(text) {
  const parts = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**')) {
      parts.push(<strong key={key++}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('*')) {
      parts.push(<em key={key++}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith('`')) {
      parts.push(
        <code key={key++} className="inline-code">
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

export default function MarkdownView({ content = '' }) {
  const lines = String(content).split('\n');
  const elements = [];
  let listBuffer = [];

  function flushList(idx) {
    if (listBuffer.length === 0) return;
    elements.push(
      <ul key={`ul-${idx}`} className="md-list">
        {listBuffer.map((item, i) => (
          <li key={i}>{renderInline(item)}</li>
        ))}
      </ul>
    );
    listBuffer = [];
  }

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }

    if (line.startsWith('#### ')) {
      flushList(idx);
      elements.push(<h4 key={idx} className="md-h4">{renderInline(line.slice(5))}</h4>);
    } else if (line.startsWith('### ')) {
      flushList(idx);
      elements.push(<h3 key={idx} className="md-h3">{renderInline(line.slice(4))}</h3>);
    } else if (line.startsWith('## ')) {
      flushList(idx);
      elements.push(<h2 key={idx} className="md-h2">{renderInline(line.slice(3))}</h2>);
    } else if (line.startsWith('# ')) {
      flushList(idx);
      elements.push(<h1 key={idx} className="md-h1">{renderInline(line.slice(2))}</h1>);
    } else if (line.startsWith('> ')) {
      flushList(idx);
      elements.push(
        <blockquote key={idx} className="md-quote">
          {renderInline(line.slice(2))}
        </blockquote>
      );
    } else if (/^[-*]\s+/.test(line)) {
      listBuffer.push(line.replace(/^[-*]\s+/, ''));
    } else {
      flushList(idx);
      elements.push(<p key={idx} className="md-p">{renderInline(line)}</p>);
    }
  });

  flushList('end');

  return <div className="md-body">{elements}</div>;
}
