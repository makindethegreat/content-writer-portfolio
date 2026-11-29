# Embedding social posts in Vevnit articles

The Article body supports an **Social post embed** block. Add it where the post should appear in the article, choose the platform, paste the canonical public post URL, and optionally provide a short caption explaining its relevance.

## Supported handling

- **X:** Use the direct status URL (for example, `https://x.com/account/status/1234567890`). The site renders an X embed iframe when the URL contains a status ID.
- **Instagram:** Use a public post or Reel URL (for example, `https://www.instagram.com/p/POST_ID/` or `https://www.instagram.com/reel/REEL_ID/`). The site renders Instagram's embed endpoint.
- **TikTok and LinkedIn:** The article currently renders a link card that opens the original post. This avoids brittle or unsupported iframe assumptions.

## Editorial and privacy notes

Use posts that are public and that you have permission to reference. Platforms can disable embedding, require login, change embed behavior, or block third-party cookies. Always check the published article after adding an embed. The original-post link remains available for X and Instagram as a fallback.

Do not paste raw iframe or script HTML. Store the canonical post URL in the CMS block instead.
