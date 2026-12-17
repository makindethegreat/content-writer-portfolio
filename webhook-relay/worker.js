function base64url(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')
}

async function verifySignature(body, signature, secret) {
  if (!signature || !secret) return false
  const match = signature.match(/t=(\d+),v1=([A-Za-z0-9_-]+)/)
  if (!match) return false
  const [, timestamp, supplied] = match
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    {name: 'HMAC', hash: 'SHA-256'},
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
  for (let i = 0; i < expected.length; i++) mismatch |= expected.charCodeAt(i) ^ supplied.charCodeAt(i)
  return mismatch === 0
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'}
  })
}

function log(level, event, details = {}) {
  const entry = {component: 'vevnit-sanity-publish-relay', event, at: new Date().toISOString(), ...details}
  console[level]('[publish-relay]', JSON.stringify(entry))
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    if (request.method === 'GET' && url.pathname === '/health') {
      return json({
        status: 'ok',
        worker: 'vevnit-sanity-publish-relay',
        configured: {
          sanityWebhookSecret: Boolean(env.SANITY_WEBHOOK_SECRET),
          githubToken: Boolean(env.GITHUB_TOKEN),
          alertWebhook: Boolean(env.FAILURE_ALERT_WEBHOOK)
        }
      })
    }

    if (request.method !== 'POST') {
      return new Response('Method not allowed', {status: 405, headers: {allow: 'POST, GET'}})
    }

    const fail = async (stage, message, status, details = {}) => {
      log('error', 'pipeline-failed', {stage, message, ...details})
      if (env.FAILURE_ALERT_WEBHOOK) {
        try {
          await fetch(env.FAILURE_ALERT_WEBHOOK, {
            method: 'POST',
            headers: {'content-type': 'application/json'},
            body: JSON.stringify({
              text: `Vevnit publishing failed at ${stage}: ${message}`,
              content: `Vevnit publishing failed at ${stage}: ${message}`,
              stage,
              details,
              timestamp: new Date().toISOString()
            })
          })
        } catch (error) {
          log('error', 'failure-alert-delivery-failed', {stage, error: error?.message || String(error)})
        }
      }
      return json({status: 'error', stage, message}, status)
    }

    if (!env.SANITY_WEBHOOK_SECRET) {
      return fail('configuration', 'Missing SANITY_WEBHOOK_SECRET', 500)
    }
    if (!env.GITHUB_TOKEN) {
      return fail('configuration', 'Missing GITHUB_TOKEN', 500)
    }

    const body = await request.text()
    const signature = request.headers.get('sanity-webhook-signature')
      || request.headers.get('x-sanity-webhook-signature')
    if (!await verifySignature(body, signature, env.SANITY_WEBHOOK_SECRET)) {
      return fail('signature-verification', 'Sanity webhook signature is missing or invalid', 401)
    }

    let payload
    try { payload = JSON.parse(body) } catch {
      return fail('payload', 'Webhook payload is not valid JSON', 400)
    }

    const id = payload._id || payload.documentId || payload.id || request.headers.get('sanity-document-id')
    const type = payload._type || request.headers.get('sanity-document-type')
    if (type && type !== 'article') {
      log('info', 'ignored-non-article', {documentId: id || null, documentType: type})
      return json({status: 'ignored', reason: 'non-article'}, 200)
    }
    if (!id || String(id).startsWith('drafts.') || String(id).startsWith('versions.')) {
      return fail('payload', 'Published article ID is missing or refers to an unpublished document', 400, {documentId: id || null})
    }

    const headers = {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
      'User-Agent': 'vevnit-sanity-publish-relay'
    }

    let response
    try {
      response = await fetch('https://api.github.com/repos/makindethegreat/content-writer-portfolio/dispatches', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          event_type: 'sanity-publish',
          client_payload: {
            documentId: id,
            webhookId: request.headers.get('sanity-webhook-id'),
            transactionId: request.headers.get('sanity-transaction-id'),
            transactionTime: request.headers.get('sanity-transaction-time'),
            idempotencyKey: request.headers.get('idempotency-key')
          }
        })
      })
    } catch (error) {
      return fail('github-dispatch', 'Network error while contacting GitHub', 502, {documentId: id, error: error?.message || String(error)})
    }

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 700)
      return fail('github-dispatch', `GitHub rejected repository dispatch with HTTP ${response.status}`, 502, {
        documentId: id,
        githubStatus: response.status,
        githubDetail: detail
      })
    }

    log('info', 'github-dispatch-accepted', {documentId: id, eventType: 'sanity-publish'})
    return json({status: 'accepted', stage: 'github-dispatch', documentId: id}, 202)
  }
}
