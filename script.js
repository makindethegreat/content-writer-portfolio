document.addEventListener("DOMContentLoaded", () => {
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
document.addEventListener('DOMContentLoaded', () => {
  const toc = document.querySelector('[data-article-toc]');
  const prose = document.querySelector('.cms-prose');
  if (!toc || !prose) return;
  const links = [...toc.querySelectorAll('[data-toc-link]')];
  const targets = links.map(link => document.getElementById(link.dataset.tocLink)).filter(Boolean);
  const toggle = toc.querySelector('.article-toc__toggle');
  const current = toc.querySelector('.article-toc__current');
  const setActive = id => {
    let activeLink = null;
    links.forEach(link => {
      const active = link.dataset.tocLink === id;
      link.classList.toggle('is-active', active);
      if (active) activeLink = link;
    });
    if (activeLink && current) current.textContent = activeLink.textContent.trim();
  };
  if (toggle) toggle.addEventListener('click', () => {
    const expanded = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!expanded));
    toc.classList.toggle('is-open', !expanded);
  });
  links.forEach(link => link.addEventListener('click', event => {
    const target = document.getElementById(link.dataset.tocLink);
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'start'});
    if (window.history && window.history.replaceState) window.history.replaceState(null, '', '#' + encodeURIComponent(target.id));
    setActive(target.id);
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
    toc.classList.remove('is-open');
  }));
  if ('IntersectionObserver' in window && targets.length) {
    const observer = new IntersectionObserver(entries => {
      const visible = entries.filter(entry => entry.isIntersecting).sort((a,b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible.length) setActive(visible[0].target.id);
    }, {rootMargin:'-18% 0px -68% 0px', threshold:0});
    targets.forEach(target => observer.observe(target));
  }
  if (targets.length) {
    const hash = decodeURIComponent(window.location.hash.slice(1));
    setActive(targets.some(target => target.id === hash) ? hash : targets[0].id);
  }
});
