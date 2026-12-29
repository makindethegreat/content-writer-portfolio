const {fetchSanityData} = require('./lib/sanity')
const {renderPortableText} = require('./lib/portable-text')
const {addHeadingIds, renderTableOfContents} = require('./lib/article-toc')
const MarkdownIt = require('markdown-it')
const markdown = new MarkdownIt({html: false, linkify: true, typographer: true})

module.exports = function (eleventyConfig) {
  // The CMS workspace and its documentation are not public website pages.
  eleventyConfig.ignores.add("sanity/**");
  eleventyConfig.addPassthroughCopy("assets");
  // Publish uploaded inline images referenced by Markdown and CMS content.
  eleventyConfig.addPassthroughCopy("uploads");
  eleventyConfig.addPassthroughCopy("blog/leadbay-vs-leadloft/assets");
  eleventyConfig.addPassthroughCopy("favicon.svg");
  eleventyConfig.addPassthroughCopy("favicon.png");
  eleventyConfig.addPassthroughCopy("apple-touch-icon.png");
  eleventyConfig.addPassthroughCopy("style.css");
  eleventyConfig.addPassthroughCopy("script.js");
  eleventyConfig.addPassthroughCopy("hero-typewriter.js");
  eleventyConfig.addPassthroughCopy("logo.png");
  eleventyConfig.addPassthroughCopy("vevnit-mark.svg");
  eleventyConfig.addPassthroughCopy("Makinde.jpg");
  eleventyConfig.addPassthroughCopy("404.html");

  // Apply the Vevnit favicon set to every generated HTML document.
  eleventyConfig.addTransform("site-favicons", function (content) {
    if (!this.page.outputPath || !this.page.outputPath.endsWith(".html")) return content;
    const faviconMarkup = [
      '<link rel="icon" type="image/svg+xml" href="/favicon.svg?v=20261207">',
      '<link rel="icon" type="image/png" sizes="48x48" href="/favicon.png?v=20261207">',
      '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=20261207">'
    ].join("\n  ");
    if (!/<head(?:\s[^>]*)?>/i.test(content)) return content;
    content = content.replace(/\s*<link[^>]+rel=["'](?:icon|apple-touch-icon)["'][^>]*href=["'][^"']*\/(?:favicon\.svg|favicon\.png|apple-touch-icon\.png)[^"']*["'][^>]*>/gi, "");
    return content.replace(/<head(?:\s[^>]*)?>/i, match => match + "\n  " + faviconMarkup);
  });


  // Sanity's legacy Markdown field can contain newline escapes as literal text
  // (\\n) instead of actual line breaks. Decode those before Markdown parsing.
  // Accept one or two backslashes to cover both common import/serialization forms.
  const normalizeEscapedNewlines = value => String(value ?? '').replace(/\\{1,2}n/g, '\n');
  eleventyConfig.addFilter("renderMarkdown", value => markdown.render(normalizeEscapedNewlines(value)));
  eleventyConfig.addFilter("portableText", renderPortableText);
  eleventyConfig.addFilter("addHeadingIds", addHeadingIds);
  eleventyConfig.addFilter("renderTableOfContents", renderTableOfContents);

  eleventyConfig.addFilter("date", (value, format) => {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return value || "";
    const options = format === "%Y-%m-%d"
      ? { year: "numeric", month: "2-digit", day: "2-digit" }
      : format === "%B %d, %Y"
        ? { year: "numeric", month: "long", day: "2-digit" }
        : { year: "numeric", month: "long" };
    return new Intl.DateTimeFormat("en", options).format(date);
  });

  eleventyConfig.addCollection("publishedPosts", function (collectionApi) {
    return collectionApi.getFilteredByGlob("content/posts/*.md")
      .filter((post) => post.data.draft !== true)
      .sort((a, b) => new Date(b.data.date) - new Date(a.data.date));
  });

  eleventyConfig.addCollection("sanityArticles", async function (collectionApi) {
    const localSlugs = new Set(collectionApi.getFilteredByGlob("content/posts/*.md")
      .filter(post => post.data.draft !== true)
      .map(post => post.data.slug || post.fileSlug));
    const data = await fetchSanityData();
    return (data.articles || []).filter(article => article.slug && !localSlugs.has(article.slug));
  });

  eleventyConfig.addCollection("allBlogPosts", async function (collectionApi) {
    const local = collectionApi.getFilteredByGlob("content/posts/*.md")
      .filter(post => post.data.draft !== true)
      .map(post => ({
        title: post.data.title,
        url: post.url,
        date: post.data.date,
        category: post.data.category || "Article",
        readTime: post.data.readTime || "",
        featuredImage: post.data.featuredImage || "",
        excerpt: post.data.excerpt || ""
      }));
    const localSlugs = new Set(local.map(post => {
      const match = post.url.match(/^\/blog\/([^/]+)/);
      return match ? match[1] : "";
    }));
    const data = await fetchSanityData();
    const cms = (data.articles || []).filter(article => article.slug && !localSlugs.has(article.slug)).map(article => ({
      title: article.title,
      url: `/blog/${article.slug}/`,
      date: article.publishedAt || "",
      category: article.category || "Article",
      readTime: "",
      featuredImage: article.coverImageUrl || article.featuredImageUrl || "",
      excerpt: article.excerpt || ""
    }));
    return [...local, ...cms].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  });

  return {
    pathPrefix: "/",
    dir: {
      input: ".",
      includes: "_includes",
      output: "_site"
    },
    templateFormats: ["md", "njk", "html"],
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
    dataTemplateEngine: "njk"
  };
};
