# Sanity → GitHub Pages publish relay

This Cloudflare Worker verifies Sanity's signed webhook request and dispatches the sanity-publish repository event. GitHub Actions then rebuilds the Eleventy site from the latest published Sanity content and deploys it to GitHub Pages.

## Required Worker secrets

Configure these under the Cloudflare Worker Settings → Variables and Secrets:

- SANITY_WEBHOOK_SECRET: the exact secret configured on the Sanity webhook.
- GITHUB_TOKEN: a GitHub fine-grained personal access token scoped to only makindethegreat/content-writer-portfolio with Contents: Read and write repository permission. GitHub's repository dispatch endpoint requires this permission. The token must not be expired or revoked.

If the GitHub token is missing, invalid, expired, or under-permissioned, the Worker returns HTTP 502 when GitHub rejects the dispatch. After changing the token, save the new value as the Worker secret named exactly GITHUB_TOKEN. Never put the token in Sanity, Studio, browser code, or this repository.

## Health check

Open:

https://vevnit-sanity-publish-relay.makindegbenga00.workers.dev/health

The response should report both sanityWebhookSecret and githubToken as true. It reveals only whether each secret is configured, never its value.

## Sanity webhook

In Sanity project settings → API → Webhooks, configure a document webhook for the production dataset:

- URL: https://vevnit-sanity-publish-relay.makindegbenga00.workers.dev/
- Events: Create, Update, Delete
- Filter: _type == "article" && !(_id in path("drafts.**"))
- Projection: {"_id": _id, "slug": slug.current, "publishedAt": publishedAt}
- Secret: same value as SANITY_WEBHOOK_SECRET in Cloudflare
- Include drafts: off

The Worker verifies the sanity-webhook-signature header against the raw request body before it contacts GitHub.

## End-to-end test

1. Check the /health endpoint; both configuration values must be true.
2. Publish or update an article in Sanity Studio.
3. In Sanity's webhook logs, confirm the delivery returns HTTP 202.
4. In GitHub Actions, confirm a new Build and deploy Vevnit with Eleventy run appears with event repository_dispatch and action sanity-publish.
5. Wait for the Pages deployment to complete, then verify the public article.

The relay logs the GitHub response status and a bounded error detail if dispatch is rejected. Use Cloudflare Worker logs to diagnose HTTP 401/403 responses from GitHub.

## Security

Never expose the GitHub token in the Sanity webhook, Studio, website, or repository. Rotate it if exposed. The Worker validates Sanity's HMAC signature before dispatching.
