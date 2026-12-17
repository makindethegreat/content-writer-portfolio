const PROJECT_ID = process.env.SANITY_PROJECT_ID || 'ae69pj79'
const DATASET = process.env.SANITY_DATASET || 'production'
const API_VERSION = '2025-01-01'

const query = `{
  "articles": *[_type == "article" && draft != true && defined(slug.current) && defined(publishedAt)] | order(publishedAt desc) {
    _id, title, "slug": slug.current, excerpt, publishedAt, category, author, funnelStage,
    seoTitle, seoDescription, canonicalUrl, markdownBody, featuredImageUrl,
    "coverImageUrl": coverImage.asset->url, "coverImageAlt": coverImage.alt,
    body[]{..., "assetUrl": asset->url, markDefs[]{..., "articleSlug": article->slug.current}}
  },
  "caseStudies": *[_type == "caseStudy" && defined(slug.current)] | order(publishedAt desc) {
    _id, title, "slug": slug.current, client, summary, category, challenge, objectives, approach, results, evidence, featured,
    "coverImageUrl": coverImage.asset->url, publishedAt, seoTitle, seoDescription
  },
  "research": *[_type == "research" && defined(slug.current)] | order(publishedAt desc) {
    _id, title, "slug": slug.current, summary, researchQuestion, hypothesis, methodology, sample, findings, limitations, sources, featured, publishedAt
  },
  "services": *[_type == "service"] | order(sortOrder asc) {
    _id, title, "slug": slug.current, summary, description, problemsSolved, deliverables, process, ctaLabel, ctaUrl, sortOrder
  },
  "resources": *[_type == "resource"] | order(dateAdded desc) {
    _id, title, url, description, resourceType, topic, featured, dateAdded
  },
  "siteSettings": *[_type == "siteSettings"][0] {
    siteName, siteDescription, homepageHeadline, homepageSubheadline, profileName, profileBio, profileImage, email, linkedin, x, ctaLabel, ctaUrl, seoTitle, seoDescription
  }
}`

let requestCache

async function fetchSanityData() {
  if (!requestCache) {
    requestCache = (async () => {
      if (!PROJECT_ID || !DATASET) {
        throw new Error('[Sanity] SANITY_PROJECT_ID and SANITY_DATASET must be configured before building the Vevnit website.')
      }

      const endpoint = `https://${PROJECT_ID}.api.sanity.io/v${API_VERSION}/data/query/${DATASET}?query=${encodeURIComponent(query)}`
      const response = await fetch(endpoint, {
        headers: {Accept: 'application/json'},
        signal: AbortSignal.timeout(20000)
      })

      if (!response.ok) {
        const detail = (await response.text()).slice(0, 500)
        throw new Error(`[Sanity] Content API returned HTTP ${response.status}: ${detail}`)
      }

      const payload = await response.json()
      if (!payload || !payload.result || !Array.isArray(payload.result.articles)) {
        throw new Error('[Sanity] Content API response is missing the expected articles collection. Refusing to deploy an incomplete blog.')
      }

      const articles = payload.result.articles
      const invalidArticles = articles.filter(article => !article._id || !article.title || !article.slug || !article.publishedAt)
      if (invalidArticles.length) {
        throw new Error(`[Sanity] ${invalidArticles.length} published article(s) are missing a required build field (_id, title, slug, or publishedAt).`)
      }

      return {
        articles,
        caseStudies: payload.result.caseStudies || [],
        research: payload.result.research || [],
        services: payload.result.services || [],
        resources: payload.result.resources || [],
        siteSettings: payload.result.siteSettings || null,
        connected: true
      }
    })().catch(error => {
      // Do not cache failures: the build should fail visibly, and a subsequent attempt may recover.
      requestCache = null
      throw error
    })
  }

  return requestCache
}

module.exports = {fetchSanityData}
