function base64url(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replace(/\\+/g, '-')
    .replace(/\\//g, '_')
    .replace(/=+$/g, '')
}

async function verifySignature(body, signature, secret) {
  if (!signature || !secret) return false
  const match = signature.match(/t=(\\d+),v1=([A-Za-z0-9_-]+)/)
  if (!match) return false
  const [, timestamp, supplied] = match
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const digest = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(`${timestamp}.${body}`)
  )
  const expected = base64url(digest)
  if (expected.length !== supplied.length) return false
  let mismatch = 0
  for (let i = 0; i < expected.length; i++) {
    mismatch |= expected.charCodeAt(i) ^ supplied.charCodeAt(i)
  }
  return mismatch === 0
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    // Safe diagnostic endpoint: reports whether secrets exist, never their values.
    if (request.method === 'GET' && url.pathname === '/health') {
      return json({
        status: 'ok',
        worker: 'vevnit-sanity-publish-relay',
        configured: {
          sanityWebhookSecret: Boolean(env.SANITY_WEBHOOK_SECRET),
          githubToken: Boolean(env.GITHUB_TOKEN)
        }
      })
    }

    if (request.method !== 'POST') {
      return new Response('Method not allowed', { status: 405, headers: { allow: 'POST, GET' } })
    }

    if (!env.SANITY_WEBHOOK_SECRET) {
      console.error('[publish-relay] Missing SANITY_WEBHOOK_SECRET')
      return new Response('Relay configuration error: Sanity secret is missing', { status: 500 })
    }
    if (!env.GITHUB_TOKEN) {
      console.error('[publish-relay] Missing GITHUB_TOKEN')
      return new Response('Relay configuration error: GitHub token is missing', { status: 500 })
    }

    const body = await request.text()
    const signature = request.headers.get('sanity-webhook-signature')
      || request.headers.get('x-sanity-webhook-signature')

    if (!await verifySignature(body, signature, env.SANITY_WEBHOOK_SECRET)) {
      console.warn('[publish-relay] Rejected webhook: invalid or missing Sanity signature')
      return new Response('Unauthorized', { status: 401 })
    }

    let payload
    try {
      payload = JSON.parse(body)
    } catch {
      return new Response('Invalid JSON', { status: 400 })
    }

    const id = payload._id || payload.documentId || payload.id
    if (payload._type && payload._type !== 'article') {
      return new Response('Ignored non-article', { status: 200 })
    }
    if (!id || String(id).startsWith('drafts.')) {
      return new Response('Ignored draft or missing ID', { status: 200 })
    }

    let response
    try {
      response = await fetch('https://api.github.com/repos/makindethegreat/content-writer-portfolio/dispatches', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${env.GITHUB_TOKEN}`,
          'Accept': 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'Content-Type': 'application/json',
          'User-Agent': 'vevnit-sanity-publish-relay'
        },
        body: JSON.stringify({
          event_type: 'sanity-publish',
          client_payload: { documentId: id }
        })
      })
    } catch (error) {
      console.error('[publish-relay] GitHub dispatch request failed:', error?.message || String(error))
      return new Response('GitHub dispatch request failed; inspect Worker logs', { status: 502 })
    }

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 1000)
      console.error('[publish-relay] GitHub rejected repository dispatch:', {
        status: response.status,
        statusText: response.statusText,
        detail
      })
      return new Response(`GitHub rejected repository dispatch (HTTP ${response.status}); inspect Worker logs and token permissions`, {
        status: 502
      })
    }

    console.log('[publish-relay] GitHub deployment event accepted:', { documentId: id })
    return new Response('Deployment requested', { status: 202 })
  }
}
