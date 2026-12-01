function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]))
}
function safeHref(value) {
  const href = String(value || '').trim()
  if (/^(https?:|mailto:|tel:|\/|#)/i.test(href)) return escapeHtml(href)
  return '#'
}
function slugifyHeading(value) {
  return String(value || '').normalize('NFKD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'section'
}
function renderInline(children = [], markDefs = []) {
  const defs = Object.fromEntries(markDefs.map(def => [def._key, def]))
  return children.map(child => {
    let text = escapeHtml(child.text || '')
    for (const mark of child.marks || []) {
      const def = defs[mark]
      if (def && def._type === 'link') text = `<a href="${safeHref(def.href)}" rel="noopener noreferrer">${text}</a>`
      else if (def && def._type === 'internalArticleLink') {
        const slug = def.articleSlug || def.article?.slug?.current
        text = slug ? `<a href="/blog/${safeHref(slug)}/">${text}</a>` : text
      } else if (mark === 'strong') text = `<strong>${text}</strong>`
      else if (mark === 'em') text = `<em>${text}</em>`
      else if (mark === 'code') text = `<code>${text}</code>`
      else if (mark === 'underline') text = `<u>${text}</u>`
    }
    return text
  }).join('')
}
function renderPortableText(blocks = []) {
  if (!Array.isArray(blocks)) return ''
  const output = []
  let listType = null
  const headingCounts = new Map()
  const closeList = () => { if (listType) output.push(`</${listType}>`); listType = null }
  const urlForEmbed = value => {
    try {
      const url = new URL(value)
      if (url.hostname === 'youtu.be') return `https://www.youtube-nocookie.com/embed/${url.pathname.slice(1)}`
      if (url.hostname.endsWith('youtube.com')) {
        const id = url.searchParams.get('v') || url.pathname.split('/').filter(Boolean).pop()
        return id ? `https://www.youtube-nocookie.com/embed/${id}` : null
      }
      if (url.hostname.endsWith('vimeo.com')) {
        const id = url.pathname.split('/').filter(Boolean).pop()
        return id && /^\d+$/.test(id) ? `https://player.vimeo.com/video/${id}` : null
      }
    } catch {}
    return null
  }
  for (const block of blocks) {
    if (block?._type === 'block') {
      const listItem = block.listItem
      if (listItem === 'bullet' || listItem === 'number') {
        const nextType = listItem === 'bullet' ? 'ul' : 'ol'
        if (listType !== nextType) { closeList(); output.push(`<${nextType}>`); listType = nextType }
        output.push(`<li>${renderInline(block.children, block.markDefs)}</li>`)
        continue
      }
      closeList()
      const inner = renderInline(block.children, block.markDefs)
      const style = block.style || 'normal'
      const tag = style === 'h2' ? 'h2' : style === 'h3' ? 'h3' : style === 'h4' ? 'h4' : style === 'blockquote' ? 'blockquote' : 'p'
      if (tag === 'h2' || tag === 'h3') {
        const base = slugifyHeading((block.children || []).map(child => child.text || '').join(' '))
        const count = (headingCounts.get(base) || 0) + 1
        headingCounts.set(base, count)
        const id = count === 1 ? base : `${base}-${count}`
        output.push(`<${tag} id="${escapeHtml(id)}" tabindex="-1">${inner}</${tag}>`)
      } else output.push(`<${tag}>${inner}</${tag}>`)
    } else if (block?._type === 'image') {
      closeList()
      const imageUrl = block.assetUrl
      if (imageUrl && /^https:\/\/cdn\.sanity\.io\/images\//.test(imageUrl)) {
        const alt = escapeHtml(block.alt || '')
        const caption = escapeHtml(block.caption || '')
        output.push(`<figure class="cms-inline-image"><img src="${escapeHtml(imageUrl)}" alt="${alt}" loading="lazy">${caption ? `<figcaption>${caption}</figcaption>` : ''}</figure>`)
      }
    } else if (block?._type === 'callout') {
      closeList()
      const tone = ['note','important','warning'].includes(block.tone) ? block.tone : 'note'
      output.push(`<aside class="cms-callout cms-callout--${tone}">${block.title ? `<strong class="cms-callout-title">${escapeHtml(block.title)}</strong>` : ''}<p>${escapeHtml(block.text || '')}</p></aside>`)
    } else if (block?._type === 'tableBlock') {
      closeList()
      const rows = block.rows || []
      if (rows.length) {
        const header = rows[0].cells || []
        const body = rows.slice(1)
        output.push(`<div class="cms-table-wrap"><table>${block.caption ? `<caption>${escapeHtml(block.caption)}</caption>` : ''}<thead><tr>${header.map(cell=>`<th scope="col">${escapeHtml(cell)}</th>`).join('')}</tr></thead><tbody>${body.map(row=>`<tr>${(row.cells||[]).map(cell=>`<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`)
      }
    } else if (block?._type === 'embed') {
      closeList()
      const embedUrl = urlForEmbed(block.url)
      if (embedUrl) output.push(`<figure class="cms-embed"><div class="cms-embed-frame"><iframe src="${embedUrl}" loading="lazy" title="${escapeHtml(block.caption || 'Embedded video')}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>${block.caption ? `<figcaption>${escapeHtml(block.caption)}</figcaption>` : ''}</figure>`)
      else output.push(`<p class="cms-embed-link"><a href="${safeHref(block.url)}" rel="noopener noreferrer">View embedded content</a></p>`)
    } else if (block?._type === 'socialEmbed') {
      closeList()
      const platform = String(block.platform || '').toLowerCase()
      const url = String(block.url || '').trim()
      const allowedHosts = {
        x: ['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com'],
        instagram: ['instagram.com', 'www.instagram.com'],
        tiktok: ['tiktok.com', 'www.tiktok.com', 'vm.tiktok.com'],
        linkedin: ['linkedin.com', 'www.linkedin.com']
      }
      let parsedUrl = null
      try { parsedUrl = new URL(url) } catch {}
      const validUrl = parsedUrl && parsedUrl.protocol === 'https:' && (allowedHosts[platform] || []).includes(parsedUrl.hostname.toLowerCase())
      const caption = escapeHtml(block.caption || '')
      const link = validUrl ? escapeHtml(parsedUrl.toString()) : '#'
      if (validUrl && block.displayMode !== 'link' && ['x','instagram'].includes(platform)) {
        const embedUrl = platform === 'x'
          ? `https://platform.twitter.com/embed/Tweet.html?id=${encodeURIComponent((parsedUrl.pathname.match(/\/(?:status|statuses)\/(\d+)/i) || [])[1] || '')}`
          : link
        const isXPost = platform === 'x' && /\/(?:status|statuses)\/\d+/i.test(parsedUrl.pathname)
        if (platform === 'instagram' && /\/(?:p|reel|tv)\//.test(parsedUrl.pathname)) {
          const instagramEmbed = link.replace(/\/?$/, '/') + 'embed/'
          output.push(`<figure class="cms-social-embed cms-social-embed--instagram"><iframe src="${instagramEmbed}" loading="lazy" title="Instagram post" allowtransparency="true"></iframe>${caption ? `<figcaption>${caption}</figcaption>` : ''}<p class="cms-social-link"><a href="${link}" target="_blank" rel="noopener noreferrer">View on Instagram</a></p></figure>`)
        } else if (isXPost) {
          output.push(`<figure class="cms-social-embed cms-social-embed--x"><iframe src="${embedUrl}" loading="lazy" title="Post on X" referrerpolicy="strict-origin-when-cross-origin"></iframe>${caption ? `<figcaption>${caption}</figcaption>` : ''}<p class="cms-social-link"><a href="${link}" target="_blank" rel="noopener noreferrer">View post on X</a></p></figure>`)
        } else {
          output.push(`<p class="cms-social-link"><a href="${link}" target="_blank" rel="noopener noreferrer">View ${escapeHtml(platform)} post</a>${caption ? ` — ${caption}` : ''}</p>`)
        }
      } else if (validUrl) {
        output.push(`<aside class="cms-social-card"><span class="cms-social-platform">${escapeHtml(platform)}</span>${caption ? `<p>${caption}</p>` : ''}<a href="${link}" target="_blank" rel="noopener noreferrer">View original post ↗</a></aside>`)
      }
    } else if (block?._type === 'ctaBlock') {
      closeList()
      output.push(`<section class="cms-cta">${block.eyebrow ? `<p class="cms-cta-eyebrow">${escapeHtml(block.eyebrow)}</p>` : ''}<h2>${escapeHtml(block.title || '')}</h2>${block.text ? `<p>${escapeHtml(block.text)}</p>` : ''}<a class="cms-cta-button" href="${safeHref(block.buttonUrl)}">${escapeHtml(block.buttonLabel || 'Learn more')}</a></section>`)
    } else if (block?._type === 'codeBlock') {
      closeList()
      const language = escapeHtml(block.language || 'text')
      output.push(`<pre class="cms-code"><code class="language-${language}">${escapeHtml(block.code || '')}</code></pre>`)
    } else closeList()
  }
  closeList()
  return output.join('\n')
}
function addHeadingIds(html = '') {
  const counts = new Map()
  return String(html).replace(/<(h2|h3)\\b([^>]*)>([\\s\\S]*?)<\\/\\1>/gi, (match, tag, attributes, inner) => {
    const text = inner.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').trim()
    const existing = (attributes.match(/\\bid=["']([^"']+)["']/i) || [])[1]
    const base = existing || slugifyHeading(text)
    const count = (counts.get(base) || 0) + 1
    counts.set(base, count)
    const id = existing || (count === 1 ? base : `${base}-${count}`)
    const cleanAttributes = attributes.replace(/\\s+id=["'][^"']*["']/i, '').replace(/\\s+tabindex=["'][^"']*["']/i, '')
    return `<${tag}${cleanAttributes} id="${escapeHtml(id)}" tabindex="-1">${inner}</${tag}>`
  })
}
function renderTableOfContents(html = '', minimumHeadings = 4) {
  const matches = [...String(html).matchAll(/<(h2|h3)\\b([^>]*)>([\\s\\S]*?)<\\/\\1>/gi)]
  const headings = matches.map(match => ({
    id: (match[2].match(/\\bid=["']([^"']+)["']/i) || [])[1],
    title: match[3].replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\\s+/g, ' ').trim(),
    level: match[1].toLowerCase()
  })).filter(item => item.id && item.title)
  if (headings.length < minimumHeadings) return ''
  return `<nav class="article-toc" aria-label="On this page" data-article-toc>
    <p class="article-toc__eyebrow">On this page</p>
    <button class="article-toc__toggle" type="button" aria-expanded="false" aria-controls="article-toc-list"><span class="article-toc__current">Jump to a section</span><span class="article-toc__chevron" aria-hidden="true"></span></button>
    <ol class="article-toc__list" id="article-toc-list">${headings.map(item => `<li class="article-toc__item article-toc__item--${item.level}"><a href="#${escapeHtml(item.id)}" data-toc-link="${escapeHtml(item.id)}">${escapeHtml(item.title)}</a></li>`).join('')}</ol>
  </nav>`
}
module.exports = {renderPortableText, addHeadingIds, renderTableOfContents}
