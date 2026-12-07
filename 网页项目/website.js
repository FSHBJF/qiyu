(() => {
  'use strict';
  document.documentElement.classList.add('has-js');
  const header = document.querySelector('.site-header');
  const nav = document.getElementById('main-nav');
  const guide = document.getElementById('guide-dialog');
  let guideOpener = null;

  const heroArt = document.querySelector('.hero-art');
  if (heroArt) {
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    heroArt.addEventListener('pointermove', event => {
      if (reducedMotion.matches) return;
      const rect = heroArt.getBoundingClientRect();
      heroArt.style.setProperty('--light-x', `${(event.clientX - rect.left) / rect.width * 100}%`);
      heroArt.style.setProperty('--light-y', `${(event.clientY - rect.top) / rect.height * 100}%`);
    });
    heroArt.addEventListener('pointerleave', () => {
      heroArt.style.removeProperty('--light-x');
      heroArt.style.removeProperty('--light-y');
    });
    const toggleLight = () => {
      const lit = heroArt.classList.toggle('is-lit');
      heroArt.setAttribute('aria-pressed', String(lit));
    };
    heroArt.addEventListener('click', toggleLight);
    heroArt.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        toggleLight();
      }
    });
  }

  const motionAllowed = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const storyCards = [...document.querySelectorAll('.story-card')];
  if (motionAllowed && 'IntersectionObserver' in window) {
    const reveal = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-revealed');
        reveal.unobserve(entry.target);
      }
    }, { threshold: .18 });
    storyCards.forEach((card, index) => {
      card.style.setProperty('--reveal-delay', `${index * 110}ms`);
      reveal.observe(card);
    });
  }

  const timelineItems = [...document.querySelectorAll('.daqi-tl-item')];
  if (timelineItems.length) {
    const timeline = document.querySelector('.daqi-timeline');
    let timelineQueued = false;
    const updateTimeline = () => {
      const bounds = timeline.getBoundingClientRect();
      const visible = bounds.top < innerHeight * .75 && bounds.bottom > innerHeight * .25;
      let current = null;
      if (visible) {
        const readingLine = innerHeight * .48;
        current = timelineItems.reduce((best, item) => {
          const rect = item.getBoundingClientRect();
          const distance = Math.abs((rect.top + rect.bottom) / 2 - readingLine);
          return !best || distance < best.distance ? { item, distance } : best;
        }, null)?.item;
      }
      timelineItems.forEach(item => item.classList.toggle('is-current', item === current));
      timelineQueued = false;
    };
    const scheduleTimeline = () => {
      if (!timelineQueued) { timelineQueued = true; requestAnimationFrame(updateTimeline); }
    };
    addEventListener('scroll', scheduleTimeline, { passive: true });
    addEventListener('resize', scheduleTimeline, { passive: true });
    updateTimeline();
  }

  if (guide) {
    guide.close();
    document.querySelectorAll('.guide-trigger, #hero-guide').forEach(button => {
      button.setAttribute('aria-haspopup', 'dialog');
      button.addEventListener('click', event => {
        event.preventDefault();
        guideOpener = button;
        guide.showModal();
        guide.scrollTop = 0;
      });
    });
    guide.querySelectorAll('.dialog-close').forEach(button => button.addEventListener('click', () => guide.close()));
    guide.addEventListener('click', event => {
      if (event.target !== guide) return;
      const rect = guide.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) guide.close();
    });
    guide.addEventListener('close', () => guideOpener?.focus({ preventScroll: true }));
  }

  document.querySelectorAll('.daqi-story').forEach(story => {
    const paragraphs = [...story.children].filter(child => child.matches('p, .daqi-quote'));
    if (!paragraphs.length) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'story-expand';
    button.textContent = '展开故事';
    button.setAttribute('aria-expanded', 'false');
    const content = document.createElement('div');
    content.className = 'story-content';
    content.id = `${story.id}-content`;
    button.setAttribute('aria-controls', content.id);
    paragraphs.forEach(paragraph => content.append(paragraph));
    story.append(content, button);
    button.addEventListener('click', () => {
      const expanded = button.getAttribute('aria-expanded') === 'true';
      button.setAttribute('aria-expanded', String(!expanded));
      button.textContent = expanded ? '展开故事' : '收起故事';
    });
  });

  // One current chapter, calculated once per animation frame during native scrolling.
  const links = [...nav.querySelectorAll('a[href^="#"]')];
  const chapters = links.map(link => ({ link, section: document.querySelector(link.getAttribute('href')) })).filter(item => item.section);
  let queued = false;
  const updateNav = () => {
    const line = header.getBoundingClientRect().height + Math.min(innerHeight * .25, 160);
    let current = null;
    for (const item of chapters) if (item.section.getBoundingClientRect().top <= line) current = item.link;
    for (const { link } of chapters) {
      link.classList.toggle('nav-active', link === current);
      if (link === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    queued = false;
  };
  const scheduleNav = () => {
    if (!queued) { queued = true; requestAnimationFrame(updateNav); }
  };
  addEventListener('scroll', scheduleNav, { passive: true });
  addEventListener('resize', scheduleNav, { passive: true });
  updateNav();
})();
