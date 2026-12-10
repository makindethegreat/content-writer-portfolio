// Shared article outline helpers for both Sanity Portable Text and Markdown HTML.
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
}

function decodeHtmlEntities(value) {
  const named = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
    rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—'
  };
  return String(value ?? '').replace(/&(#(?:x[\da-f]+|\d+)|[a-z][a-z\d]+);/gi, (match, entity) => {
    if (entity[0] !== '#') return Object.prototype.hasOwnProperty.call(named, entity) ? named[entity] : match;
    const isHex = entity[1]?.toLowerCase() === 'x';
    const point = Number.parseInt(entity.slice(isHex ? 2 : 1), isHex ? 16 : 10);
    if (!Number.isFinite(point) || point < 0 || point > 0x10ffff) return match;
    try { return String.fromCodePoint(point); } catch { return match; }
  });
}

function headingText(html) {
  return decodeHtmlEntities(String(html ?? '')
    .replace(/<!--([\s\S]*?)-->/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim());
}

function slugifyHeading(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'section';
}

/**
 * Add stable, unique IDs to h2/h3 elements. Existing author-provided IDs are
 * retained unless duplicated in the same article.
 */
function addHeadingIds(html = '') {
  const used = new Set();
  return String(html ?? '').replace(/<(h[23])\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi,
    (match, tag, attributes, inner) => {
      const currentId = (attributes.match(/\bid\s*=\s*(["'])(.*?)\1/i) || [])[2];
      const base = (currentId || slugifyHeading(headingText(inner))).trim() || 'section';
      let id = base;
      let suffix = 2;
      while (used.has(id)) id = `${base}-${suffix++}`;
      used.add(id);

      const cleanAttributes = attributes
        .replace(/\s+id\s*=\s*(["']).*?\1/i, '')
        .replace(/\s+tabindex\s*=\s*(["']).*?\1/i, '');
      return `<${tag}${cleanAttributes} id="${escapeHtml(id)}" tabindex="-1">${inner}</${tag}>`;
    });
}

/**
 * Build a semantic outline from the already-rendered article HTML. Keep h2
 * and h3 hierarchy, and omit the TOC when an article has fewer than two
 * meaningful sections.
 */
function renderTableOfContents(html = '', minimumHeadings = 2) {
  const headings = [];
  const source = String(html ?? '');
  const headingPattern = /<(h[23])\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi;
  let match;

  while ((match = headingPattern.exec(source)) !== null) {
    const id = (match[2].match(/\bid\s*=\s*(["'])(.*?)\1/i) || [])[2];
    const title = headingText(match[3]);
    if (id && title) headings.push({ id, title, level: match[1].toLowerCase() });
  }

  if (headings.length < minimumHeadings) return '';

  const items = headings.map(({ id, title, level }) =>
    `<li class="article-toc__item article-toc__item--${level}"><a href="#${escapeHtml(id)}" data-toc-link="${escapeHtml(id)}">${escapeHtml(title)}</a></li>`
  ).join('');

  return `<nav class="article-toc" aria-label="Table of contents" data-article-toc>
    <div class="article-toc__panel">
      <h2 class="article-toc__title">Table of Contents</h2>
      <ol class="article-toc__list">${items}</ol>
    </div>
  </nav>`;
}

module.exports = { addHeadingIds, renderTableOfContents, slugifyHeading };
