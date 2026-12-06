/* Abdelrahman Mohamed — portfolio interaction layer
   Lightweight, dependency-free motion + UI behaviour. */
(() => {
  'use strict';

  const doc = document;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const $ = (sel, ctx = doc) => ctx.querySelector(sel);
  const $$ = (sel, ctx = doc) => Array.from(ctx.querySelectorAll(sel));
  const base = (doc.querySelector('meta[name="app-base"]')?.content || '').replace(/\/$/, '');

  const toast = (message) => {
    const el = $('[data-toast]');
    if (!el) return;
    el.textContent = message;
    el.classList.add('is-visible');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('is-visible'), 3600);
  };
  window.toast = toast;

  /* ---------------- Header + progress ---------------- */
  const header = $('[data-header]');
  const progress = $('.scroll-progress');
  let lastY = window.scrollY;
  let ticking = false;
  let parallaxItems = [];

  const onScrollFrame = () => {
    const y = window.scrollY;
    if (header) {
      header.classList.toggle('is-scrolled', y > 24);
      if (!doc.body.classList.contains('menu-open')) {
        header.classList.toggle('is-hidden', y > lastY && y > 420);
      }
    }
    if (progress) {
      const max = doc.documentElement.scrollHeight - window.innerHeight;
      progress.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
    }
    if (parallaxItems.length) updateParallax(y);
    lastY = y;
    ticking = false;
  };

  const requestScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(onScrollFrame);
    }
  };
  window.addEventListener('scroll', requestScroll, { passive: true });
  onScrollFrame();

  /* ---------------- Mobile menu ---------------- */
  const menuToggle = $('[data-menu-toggle]');
  const menu = $('[data-menu]');
  let lastFocus = null;

  const setMenu = (open) => {
    doc.body.classList.toggle('menu-open', open);
    doc.body.classList.toggle('no-scroll', open);
    if (menuToggle) {
      menuToggle.setAttribute('aria-expanded', String(open));
      menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }
    if (menu) menu.setAttribute('aria-hidden', String(!open));
    if (open) {
      lastFocus = doc.activeElement;
      const first = menu?.querySelector('a');
      if (first) first.focus({ preventScroll: true });
    } else if (lastFocus) {
      lastFocus.focus({ preventScroll: true });
    }
  };

  menuToggle?.addEventListener('click', () => setMenu(!doc.body.classList.contains('menu-open')));
  $$('[data-menu] a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && doc.body.classList.contains('menu-open')) setMenu(false);
  });
  window.matchMedia('(min-width: 861px)').addEventListener('change', (e) => {
    if (e.matches && doc.body.classList.contains('menu-open')) setMenu(false);
  });

  /* ---------------- Reveal on scroll ---------------- */
  // Elements clipped to zero height cannot intersect, so a clipped frame is
  // revealed by observing its nearest unclipped host instead.
  const imageTargets = $$('[data-reveal-img]');
  const imageHosts = new Map();
  imageTargets.forEach((el) => {
    const host = el.closest('[data-reveal], .featured__item') || el.parentElement || el;
    if (!imageHosts.has(host)) imageHosts.set(host, []);
    imageHosts.get(host).push(el);
  });

  const revealTargets = [...new Set([
    ...$$('[data-reveal], [data-wf], .featured__item'),
    ...imageHosts.keys(),
  ])].filter((el) => !el.hasAttribute('data-reveal-img'));

  revealTargets.forEach((el) => {
    const siblings = Array.from(el.parentElement?.children || []).filter((c) => c.hasAttribute?.('data-reveal'));
    const index = Math.max(0, siblings.indexOf(el));
    if (!el.style.getPropertyValue('--delay')) {
      el.style.setProperty('--delay', `${Math.min(index, 3) * 90}ms`);
    }
  });

  const reveal = (el) => {
    el.classList.add('is-in');
    (imageHosts.get(el) || []).forEach((img) => img.classList.add('is-in'));
  };

  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          reveal(entry.target);
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    revealTargets.forEach((el) => io.observe(el));

    const lateObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          lateObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.35 });
    $$('.wf').forEach((el) => lateObserver.observe(el));
  } else {
    revealTargets.forEach(reveal);
    imageTargets.forEach((el) => el.classList.add('is-in'));
    $$('.wf').forEach((el) => el.classList.add('is-in'));
  }

  // Hero intro
  requestAnimationFrame(() => doc.body.classList.add('is-ready'));

  /* ---------------- Parallax ---------------- */
  parallaxItems = reduceMotion.matches ? [] : $$('[data-parallax]').map((el) => ({
    el,
    speed: parseFloat(el.dataset.parallax) || 0.06,
    start: el.getBoundingClientRect().top + window.scrollY,
  }));

  function updateParallax(y) {
    const vh = window.innerHeight;
    parallaxItems.forEach(({ el, speed, start }) => {
      const offset = (y + vh - start) * speed;
      const clamped = Math.max(-60, Math.min(60, offset - 30));
      el.style.transform = `translate3d(0, ${clamped}px, 0)`;
    });
  }

  /* ---------------- Custom cursor ---------------- */
  if (finePointer.matches && !reduceMotion.matches) {
    const dot = $('.cursor');
    const ring = $('.cursor__ring');
    let mx = window.innerWidth / 2;
    let my = window.innerHeight / 2;
    let rx = mx;
    let ry = my;
    let currentTarget = null;

    window.addEventListener('pointermove', (e) => {
      mx = e.clientX;
      my = e.clientY;
      dot.classList.add('is-active');
      ring.classList.add('is-active');
      dot.style.transform = `translate(${mx}px, ${my}px) translate(-50%, -50%)`;
    }, { passive: true });

    const loop = () => {
      rx += (mx - rx) * 0.16;
      ry += (my - ry) * 0.16;
      ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);

    const interactive = 'a, button, [data-cursor], input, select, textarea, .project-card, .frame';
    doc.addEventListener('pointerover', (e) => {
      const target = e.target.closest(interactive);
      if (target && target !== currentTarget) {
        currentTarget = target;
        dot.classList.add('is-link');
        ring.classList.add('is-link');
      }
    });
    doc.addEventListener('pointerout', (e) => {
      if (currentTarget && !e.relatedTarget?.closest?.(interactive)) {
        currentTarget = null;
        dot.classList.remove('is-link');
        ring.classList.remove('is-link');
      }
    });
    window.addEventListener('blur', () => {
      dot.classList.remove('is-active');
      ring.classList.remove('is-active');
    });
  }

  /* ---------------- Accordion (expertise) ---------------- */
  const accordion = $('[data-accordion]');
  if (accordion) {
    const rows = $$('.skill-row', accordion);
    const setHeight = (row, open) => {
      const body = $('.skill-row__body', row);
      if (!body) return;
      body.style.height = open ? `${body.scrollHeight}px` : '0px';
    };

    rows.forEach((row) => {
      const btn = $('.skill-row__head', row);
      if (row.classList.contains('is-open')) setHeight(row, true);
      btn?.addEventListener('click', () => {
        const willOpen = !row.classList.contains('is-open');
        if (willOpen) {
          rows.forEach((other) => {
            if (other !== row && other.classList.contains('is-open')) {
              other.classList.remove('is-open');
              $('.skill-row__head', other)?.setAttribute('aria-expanded', 'false');
              setHeight(other, false);
            }
          });
        }
        row.classList.toggle('is-open', willOpen);
        btn.setAttribute('aria-expanded', String(willOpen));
        setHeight(row, willOpen);
      });
    });

    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        rows.forEach((row) => {
          if (row.classList.contains('is-open')) setHeight(row, true);
        });
      }, 180);
    });
  }

  /* ---------------- Category tabs ---------------- */
  const catBrowser = $('[data-cat-browser]');
  if (catBrowser) {
    const tabs = $$('[role="tab"]', catBrowser);
    const panels = $$('[role="tabpanel"]', catBrowser);
    const activate = (tab) => {
      tabs.forEach((t) => {
        const isActive = t === tab;
        t.setAttribute('aria-selected', String(isActive));
        t.tabIndex = isActive ? 0 : -1;
      });
      panels.forEach((panel) => {
        const show = panel.id === tab.getAttribute('aria-controls');
        panel.hidden = !show;
        if (show) {
          panel.classList.remove('is-entering');
          void panel.offsetWidth;
          panel.classList.add('is-entering');
          $$('[data-reveal], .project-card', panel).forEach((el) => el.classList.add('is-in'));
        }
      });
    };

    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => activate(tab));
      tab.addEventListener('keydown', (e) => {
        let next = null;
        if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
        if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
        if (e.key === 'Home') next = tabs[0];
        if (e.key === 'End') next = tabs[tabs.length - 1];
        if (next) {
          e.preventDefault();
          next.focus();
          activate(next);
        }
      });
    });

    const hashTab = location.hash ? tabs.find((t) => `#${t.id.replace('tab-', '')}` === location.hash) : null;
    if (hashTab) activate(hashTab);
  }

  /* ---------------- Hover-scroll website previews ---------------- */
  $$('[data-hover-scroll]').forEach((viewport) => {
    const img = $('img', viewport);
    const scrollSrc = img?.dataset.scrollSrc;
    if (!img || !scrollSrc) return;
    let loaded = false;
    let hovering = false;

    const start = () => {
      const overflow = img.offsetHeight - viewport.clientHeight;
      if (overflow < 24) return;
      const duration = Math.min(13, Math.max(6, overflow / 190));
      viewport.style.setProperty('--scroll-y', `-${overflow}px`);
      viewport.style.setProperty('--scroll-dur', `${duration}s`);
      viewport.classList.add('is-scrolling');
    };

    const stop = () => {
      if (!viewport.classList.contains('is-scrolling')) return;
      viewport.classList.remove('is-scrolling');
      viewport.style.setProperty('--scroll-dur', '0.7s');
      window.setTimeout(() => {
        if (!viewport.classList.contains('is-scrolling')) {
          viewport.style.setProperty('--scroll-y', '0px');
          viewport.style.setProperty('--scroll-dur', '');
        }
      }, 720);
    };

    const load = () => {
      if (loaded) return;
      loaded = true;
      const pre = new Image();
      pre.onload = () => {
        img.src = scrollSrc;
        requestAnimationFrame(() => {
          if (hovering) start();
        });
      };
      pre.src = scrollSrc;
    };

    if (!finePointer.matches) return;
    viewport.addEventListener('pointerenter', () => {
      hovering = true;
      load();
      start();
    });
    viewport.addEventListener('pointerleave', () => {
      hovering = false;
      stop();
    });
  });

  /* ---------------- Before / after comparison ---------------- */
  $$('[data-compare]').forEach((compare) => {
    const range = $('[data-compare-range]', compare);
    if (!range) return;
    const update = () => compare.style.setProperty('--pos', `${range.value}%`);
    range.addEventListener('input', update);
    update();
  });

  /* ---------------- Contact form ---------------- */
  const contactForm = $('[data-contact-form]');
  if (contactForm) {
    const started = Date.now();
    const elapsed = $('[data-elapsed]', contactForm);
    const submit = $('[data-submit]', contactForm);
    const alertBox = $('[data-form-alert]', contactForm);
    const success = $('[data-form-success]', contactForm);
    const label = $('[data-submit-label]', contactForm);

    const clearErrors = () => {
      $$('.field.is-invalid', contactForm).forEach((f) => f.classList.remove('is-invalid'));
      $$('[data-error-for]', contactForm).forEach((s) => { s.textContent = ''; });
      if (alertBox) {
        alertBox.classList.remove('is-visible');
        alertBox.textContent = '';
      }
    };

    const showErrors = (errors) => {
      Object.entries(errors).forEach(([key, message]) => {
        const input = contactForm.querySelector(`[name="${key}"]`);
        const field = input?.closest('.field');
        const slot = contactForm.querySelector(`[data-error-for="${key}"]`);
        if (field) field.classList.add('is-invalid');
        if (slot) slot.textContent = message;
      });
      const first = contactForm.querySelector('.field.is-invalid input, .field.is-invalid textarea');
      first?.focus({ preventScroll: false });
    };

    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearErrors();
      if (elapsed) elapsed.value = String(Date.now() - started);

      const data = Object.fromEntries(new FormData(contactForm).entries());
      const localErrors = {};
      if (!data.name || data.name.trim().length < 2) localErrors.name = 'Please enter your full name.';
      if (!data.email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) localErrors.email = 'Please enter a valid email address.';
      if (!data.message || data.message.trim().length < 15) localErrors.message = 'Tell me a little more about the project (15+ characters).';
      if (Object.keys(localErrors).length) {
        showErrors(localErrors);
        return;
      }

      submit.disabled = true;
      submit.classList.add('is-loading');
      if (label) label.textContent = 'Sending';

      try {
        const response = await fetch(`${base}/api/index.php?r=contact`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.ok) {
          if (result.errors) {
            showErrors(result.errors);
          } else if (alertBox) {
            alertBox.textContent = result.error || 'Your message could not be sent. Please try WhatsApp or email.';
            alertBox.classList.add('is-visible');
          }
          toast(result.error || 'Please check the highlighted fields.');
          return;
        }
        contactForm.classList.add('is-sent');
        success?.classList.add('is-visible');
        success?.setAttribute('tabindex', '-1');
        success?.focus({ preventScroll: true });
        success?.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'center' });
      } catch (error) {
        if (alertBox) {
          alertBox.textContent = 'Network error — please check your connection, or message me on WhatsApp.';
          alertBox.classList.add('is-visible');
        }
      } finally {
        submit.disabled = false;
        submit.classList.remove('is-loading');
        if (label) label.textContent = 'Send message';
      }
    });
  }

  /* ---------------- Lightbox ---------------- */
  const lightboxLinks = $$('[data-lightbox]');
  if (lightboxLinks.length) {
    const box = doc.createElement('div');
    box.className = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Image preview');
    box.innerHTML = '<button class="lightbox__close" type="button" aria-label="Close preview"></button><img alt="">';
    const img = $('img', box);
    const closeBtn = $('.lightbox__close', box);
    closeBtn.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg>';
    doc.body.appendChild(box);

    const close = () => {
      box.classList.remove('is-open');
      doc.body.classList.remove('no-scroll');
    };

    lightboxLinks.forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        img.src = link.getAttribute('href');
        img.alt = link.dataset.lightbox || '';
        box.classList.add('is-open');
        doc.body.classList.add('no-scroll');
        closeBtn.focus();
      });
    });
    box.addEventListener('click', (e) => {
      if (e.target === box || e.target === closeBtn) close();
    });
    doc.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && box.classList.contains('is-open')) close();
    });
  }

  /* ---------------- Page transitions ---------------- */
  if (!reduceMotion.matches) {
    doc.addEventListener('click', (e) => {
      const link = e.target.closest('a');
      if (!link) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const href = link.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || link.target === '_blank' || link.hasAttribute('download')) return;
      let url;
      try { url = new URL(href, location.href); } catch { return; }
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.hash) return;
      e.preventDefault();
      doc.body.classList.add('is-leaving');
      window.setTimeout(() => { location.href = url.href; }, 180);
    });
  }

  /* ---------------- Anchor offset for fixed header ---------------- */
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (!id || id === '#') return;
      const target = doc.querySelector(id);
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
      history.replaceState(null, '', id);
    });
  });

  /* ---------------- Current year fallback ---------------- */
  const yearEls = $$('[data-year]');
  yearEls.forEach((el) => { el.textContent = String(new Date().getFullYear()); });
})();
