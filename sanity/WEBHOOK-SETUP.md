# Vevnit CMS publishing automation

The public website is a static Eleventy build deployed through GitHub Pages. Publishing an article in Sanity should trigger this pipeline:

Sanity publish → signed Sanity webhook → Cloudflare Worker relay → GitHub repository dispatch → Eleventy build → GitHub Pages deployment.

## Event contract

The relay sends a sanity-publish repository dispatch event to:

https://api.github.com/repos/makindethegreat/content-writer-portfolio/dispatches

The request uses a GitHub fine-grained token stored only as the Cloudflare Worker secret GITHUB_TOKEN. The token must be scoped to this repository with Contents: Read and write permission.

## Sanity webhook

Configure a document webhook in the production dataset:

- URL: https://vevnit-sanity-publish-relay.makindegbenga00.workers.dev/
- Events: Create, Update, Delete
- Filter: _type == "article" && !(_id in path("drafts.**"))
- Projection: {"_id": _id, "slug": slug.current, "publishedAt": publishedAt}
- Secret: a long random secret, identical to the Cloudflare Worker SANITY_WEBHOOK_SECRET.
- Include drafts: disabled.

The Worker verifies the signature using the raw body. It ignores draft IDs and non-article documents.

## Cloudflare Worker secrets

Set these under Worker Settings → Variables and Secrets:

- SANITY_WEBHOOK_SECRET: same secret configured in Sanity.
- GITHUB_TOKEN: valid fine-grained GitHub PAT, repository-only, with Contents: Read and write permission.

Never store the GitHub token in Sanity, the Studio, frontend environment variables, or the repository.

## Diagnostics

The health endpoint is:

https://vevnit-sanity-publish-relay.makindegbenga00.workers.dev/health

It should return sanityWebhookSecret: true and githubToken: true.

A Sanity delivery response of HTTP 202 means GitHub accepted the event. HTTP 502 means the relay could not dispatch the event; inspect Cloudflare Worker logs for the GitHub response code. HTTP 401 means the Sanity signature is missing or does not match the configured secret.

After a successful delivery, GitHub Actions should show a repository_dispatch run for action sanity-publish. The workflow rebuilds the static site from the latest public Sanity dataset and deploys it to GitHub Pages.
