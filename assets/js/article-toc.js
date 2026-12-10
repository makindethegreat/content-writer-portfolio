document.addEventListener('DOMContentLoaded', () => {
  const toc = document.querySelector('[data-article-toc]');
  const prose = document.querySelector('.cms-prose');
  if (!toc || !prose) return;

  const links = Array.from(toc.querySelectorAll('[data-toc-link]'));
  const sections = links
    .map(link => document.getElementById(link.dataset.tocLink))
    .filter(Boolean);

  const setActive = id => {
    links.forEach(link => {
      const active = link.dataset.tocLink === id;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };

  // Let the browser handle native hash navigation, history, and keyboard use.
  if ('IntersectionObserver' in window && sections.length) {
    const observer = new IntersectionObserver(entries => {
      const visible = entries
        .filter(entry => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible.length) setActive(visible[0].target.id);
    }, { rootMargin: '-15% 0px -70% 0px', threshold: 0 });

    sections.forEach(section => observer.observe(section));
  }

  const hash = decodeURIComponent(window.location.hash.slice(1));
  if (hash && sections.some(section => section.id === hash)) setActive(hash);
  else if (sections.length) setActive(sections[0].id);
});
