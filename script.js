document.addEventListener("DOMContentLoaded", () => {
  // Open off-domain web links in a separate tab without changing internal navigation.
  // Apply this both to links already in the document and links inserted later by CMS content.
  const siteHost = window.location.hostname.replace(/^www\./i, "");
  const prepareExternalLink = link => {
    if (!link || !link.hasAttribute("href")) return;
    let destination;
    try {
      destination = new URL(link.getAttribute("href"), window.location.href);
    } catch (_) {
      return;
    }

    if (!["http:", "https:"].includes(destination.protocol)) return;
    const destinationHost = destination.hostname.replace(/^www\./i, "");
    const isSameSite = destinationHost === siteHost || destinationHost.endsWith("." + siteHost);
    if (!isSameSite) {
      link.setAttribute("target", "_blank");
      const relValues = new Set((link.getAttribute("rel") || "").split(/\\s+/).filter(Boolean));
      relValues.add("noopener");
      relValues.add("noreferrer");
      link.setAttribute("rel", Array.from(relValues).join(" "));
    }
  };

  // Initial pass covers server-rendered article links.
  document.querySelectorAll("a[href]").forEach(prepareExternalLink);

  // Delegated capture handles dynamically inserted CMS links and overrides target changes
  // made by other click handlers before the browser performs the link's default action.
  document.addEventListener("click", event => {
    const link = event.target.closest("a[href]");
    if (link) prepareExternalLink(link);
  }, true);
  document.addEventListener("auxclick", event => {
    const link = event.target.closest("a[href]");
    if (link) prepareExternalLink(link);
  }, true);

  const toggle = document.querySelector(".menu-toggle");
  const menu = document.querySelector("#primary-menu");
  if (toggle && menu) {
    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      toggle.setAttribute("aria-label", open ? "Open navigation menu" : "Close navigation menu");
      menu.classList.toggle("is-open", !open);
    });
    menu.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Open navigation menu");
      menu.classList.remove("is-open");
    }));
  }

  // Vevnit geometric inline article CTA: funnel stage retained for analytics.
  const articleCta = document.querySelector("[data-article-cta]");
  if (articleCta) {
    const articleStage = (articleCta.dataset.stage || "tofu").toLowerCase();
    const trackInline = eventName => {
      const payload = {event:eventName,cta_stage:articleStage,cta_page:window.location.pathname};
      if(window.dataLayer && Array.isArray(window.dataLayer)) window.dataLayer.push(payload);
      window.dispatchEvent(new CustomEvent("vevnit:article-cta",{detail:payload}));
    };
    trackInline("article_cta_view");
    articleCta.querySelector(".cms-article-cta__button")?.addEventListener("click",()=>trackInline("article_cta_click"));
    articleCta.querySelector(".cms-article-cta__secondary")?.addEventListener("click",()=>trackInline("article_cta_secondary_click"));
  }

  // Vevnit sticky conversion CTA
  const stickyCta = document.querySelector("[data-sticky-cta]");
  if (stickyCta) {
    const stage = document.body.classList.contains("vevnit-home") ? "home" : (stickyCta.dataset.stage || "tofu").toLowerCase();
    const ctaCopy = {
      home: {headline:"Your product deserves better content.",description:"Let's build the content engine behind your growth.",button:"Book free call",href:"mailto:makindegbenga00@gmail.com?subject=Vevnit%20project%20enquiry"},
      tofu: {headline:"Your content should be doing more.",description:"Let's find the gaps between content and growth.",button:"Explore what we can do",href:"/work-with-me/"},
      mofu: {headline:"Turn product differentiation into buyer-decision content.",description:"Let's build a strategy around your business.",button:"Discuss your strategy",href:"mailto:makindegbenga00@gmail.com?subject=Vevnit%20content%20strategy%20enquiry"},
      bofu: {headline:"Your content engine needs the right partner.",description:"Let's build the content engine behind your growth.",button:"Book free call",href:"mailto:makindegbenga00@gmail.com?subject=Vevnit%20project%20enquiry"}
    };
    const copy = ctaCopy[stage] || ctaCopy.tofu;
    stickyCta.querySelector(".vevnit-sticky-cta__headline").textContent = copy.headline;
    stickyCta.querySelector(".vevnit-sticky-cta__description").textContent = copy.description;
    const ctaLink = stickyCta.querySelector(".vevnit-sticky-cta__button");
    ctaLink.textContent = copy.button + " ↗";
    ctaLink.href = copy.href;
    const storageKey = "vevnit-sticky-cta-dismissed";
    const isDismissed = () => { try { return sessionStorage.getItem(storageKey) === "1"; } catch (_) { return false; } };
    const track = (eventName) => {
      const payload = {event:eventName,cta_stage:stage,cta_page:window.location.pathname};
      if (window.dataLayer && Array.isArray(window.dataLayer)) window.dataLayer.push(payload);
      window.dispatchEvent(new CustomEvent("vevnit:sticky-cta",{detail:payload}));
    };
    let trackedView = false;
    const show = () => {
      if (isDismissed()) return;
      stickyCta.classList.add("is-visible");
      stickyCta.setAttribute("aria-hidden","false");
      if (!trackedView) { trackedView=true; track("sticky_cta_view"); }
    };
    const hide = () => { stickyCta.classList.remove("is-visible"); stickyCta.setAttribute("aria-hidden","true"); };
    const threshold = stage === "home" ? 0.20 : 0.30;
    const onScroll = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const progress = maxScroll > 0 ? window.scrollY / maxScroll : 0;
      if (progress >= threshold) show(); else hide();
    };
    stickyCta.querySelector(".vevnit-sticky-cta__close").addEventListener("click", () => {
      hide();
      try { sessionStorage.setItem(storageKey,"1"); } catch (_) {}
      track("sticky_cta_dismiss");
    });
    ctaLink.addEventListener("click", () => track("sticky_cta_click"));
    if (!isDismissed()) { window.addEventListener("scroll",onScroll,{passive:true}); onScroll(); }
  }
});