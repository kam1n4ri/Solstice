import React from 'react';

export type ChangeCategoryKey = 'new' | 'updates' | 'fixes';

export interface CategorizedGroup {
  key: ChangeCategoryKey;
  label: string;
  items: string[];
}

function renderTokens(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-on-surface">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={i}
          className="px-1.5 py-0.5 rounded bg-slate-200/60 dark:bg-white/[0.07] text-[11px] font-mono text-on-surface"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

/**
 * Safely renders inline **bold**, `code`, and leading `Label:` prefixes
 * without raw markdown symbols or HTML injection.
 */
export function renderInlineReleaseText(text: string): React.ReactNode {
  const cleaned = text.replace(/^#{1,6}\s+/, '');
  const prefixMatch = cleaned.match(/^([^:*`]{2,28}:)\s+([\s\S]+)$/);
  if (prefixMatch) {
    return (
      <>
        <strong className="font-semibold text-on-surface">{prefixMatch[1]}</strong>{' '}
        {renderTokens(prefixMatch[2])}
      </>
    );
  }
  return renderTokens(cleaned);
}

export function classifyHighlights(highlights: string[]): CategorizedGroup[] {
  const buckets: Record<ChangeCategoryKey, string[]> = { new: [], updates: [], fixes: [] };

  for (const item of highlights) {
    const clean = item.replace(/\*\*/g, '').toLowerCase();
    if (/^(fix|bug|security|resolved|corrected)/.test(clean) || /\bfixed\b/.test(clean.slice(0, 32))) {
      buckets.fixes.push(item);
    } else if (/^(new|added|initial|introducing|launch)/.test(clean)) {
      buckets.new.push(item);
    } else {
      buckets.updates.push(item);
    }
  }

  const order: Array<{ key: ChangeCategoryKey; label: string }> = [
    { key: 'new', label: 'New' },
    { key: 'updates', label: 'Updates' },
    { key: 'fixes', label: 'Bug Fixes' },
  ];

  return order
    .filter((entry) => buckets[entry.key].length > 0)
    .map((entry) => ({ key: entry.key, label: entry.label, items: buckets[entry.key] }));
}
