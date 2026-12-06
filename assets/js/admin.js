/* ==========================================================================
   Portfolio console
   ========================================================================== */
(() => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const base = ($('meta[name="app-base"]') || {}).content || '';
  const apiUrl = (route) => `${base}/api/index.php?r=${encodeURIComponent(route)}`;

  let csrf = '';
  const state = {
    site: null,
    projects: [],
    messages: [],
    stats: {},
    checks: {},
    integrations: {},
    maxUpload: '',
    ui: { q: '', filter: 'all' },
    drawer: null,
  };

  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mediaUrl = (path) => (!path ? '' : /^https?:/i.test(path) ? path : `${base}/${String(path).replace(/^\//, '')}`);
  const fmtDate = (iso) => {
    if (!iso) return '—';
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };
  const fmtDateTime = (iso) => {
    if (!iso) return '—';
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };
  const lines = (value) => String(value || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const tagsOf = (value) => String(value || '').split(',').map((s) => s.trim()).filter(Boolean);
  const excerpt = (text, n = 90) => {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    return t.length > n ? `${t.slice(0, n).trimEnd()}…` : t;
  };
  const statusLabel = { live: 'Live', preview: 'Preview soon', private: 'Private', development: 'In development', unavailable: 'Unavailable' };
  const platformName = (id) => {
    const p = (state.site?.platforms || []).find((x) => x.id === id);
    return p ? p.name : (id || '—');
  };
  const categoryName = (id) => {
    const c = (state.site?.categories || []).find((x) => x.id === id);
    return c ? c.name : (id || '—');
  };

  /* ---------- API ---------- */

  async function api(route, payload) {
    const init = { method: payload === undefined ? 'GET' : 'POST', credentials: 'same-origin', headers: {} };
    if (payload instanceof FormData) {
      init.body = payload;
    } else if (payload !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(payload);
    }
    if (csrf) init.headers['X-CSRF-Token'] = csrf;

    const res = await fetch(apiUrl(route), init);
    let data = {};
    try { data = await res.json(); } catch { data = {}; }
    if (res.status === 401 && document.body.dataset.authed === '1') {
      location.reload();
      throw new Error('Session expired.');
    }
    if (!res.ok || data.ok === false) {
      const error = new Error(data.error || (data.errors ? Object.values(data.errors)[0] : 'The request could not be completed.'));
      error.data = data;
      error.status = res.status;
      throw error;
    }
    return data;
  }

  function toast(message, tone = 'ok') {
    const box = $('[data-toasts]');
    if (!box) return;
    const el = document.createElement('div');
    el.className = `toast${tone === 'error' ? ' toast--error' : ''}`;
    el.textContent = message;
    box.appendChild(el);
    setTimeout(() => {
      el.classList.add('is-out');
      setTimeout(() => el.remove(), 320);
    }, 3400);
  }

  function confirmDialog({ title = 'Are you sure?', body = '', confirm = 'Confirm', danger = false }) {
    return new Promise((resolve) => {
      const modal = $('[data-modal]');
      const panel = $('.modal__panel', modal);
      panel.classList.remove('modal__panel--wide');
      $('[data-modal-title]').textContent = title;
      $('[data-modal-body]').innerHTML = body;
      const confirmBtn = $('[data-modal-confirm]');
      confirmBtn.hidden = false;
      confirmBtn.textContent = confirm;
      confirmBtn.className = `btn ${danger ? 'btn--danger' : 'btn--ink'}`;
      const cancelBtn = $('[data-modal-cancel]');
      cancelBtn.textContent = 'Cancel';
      modal.hidden = false;

      const finish = (value) => {
        modal.hidden = true;
        confirmBtn.onclick = null;
        cancelBtn.onclick = null;
        $('[data-modal-close]').onclick = null;
        document.removeEventListener('keydown', onKey);
        resolve(value);
      };
      const onKey = (e) => { if (e.key === 'Escape') finish(false); };
      confirmBtn.onclick = () => finish(true);
      cancelBtn.onclick = () => finish(false);
      $('[data-modal-close]').onclick = () => finish(false);
      document.addEventListener('keydown', onKey);
    });
  }

  function spinner() { return '<span class="spinner" aria-hidden="true"></span>'; }

  function busy(button, on, label) {
    if (!button) return;
    if (on) {
      button.dataset.label = button.innerHTML;
      button.disabled = true;
      button.innerHTML = `${spinner()} ${esc(label || 'Working…')}`;
    } else {
      button.disabled = false;
      if (button.dataset.label) button.innerHTML = button.dataset.label;
    }
  }

  /* ---------- Auth screens ---------- */

  const authForm = $('[data-auth-form]');
  if (authForm) {
    const errorBox = $('[data-auth-error]');
    authForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const mode = authForm.dataset.authForm;
      const data = Object.fromEntries(new FormData(authForm).entries());
      const showError = (message) => {
        errorBox.textContent = message;
        errorBox.hidden = false;
      };
      errorBox.hidden = true;
      if (mode === 'setup' && data.password !== data.confirm) {
        showError('The two passwords do not match.');
        return;
      }
      const button = $('button[type="submit"]', authForm);
      busy(button, true, mode === 'setup' ? 'Creating access' : 'Signing in');
      try {
        await api(mode, { username: data.username, password: data.password });
        location.reload();
      } catch (err) {
        showError(err.message);
        busy(button, false);
      }
    });
    return;
  }

  if (document.body.dataset.authed !== '1') return;

  /* ---------- Boot ---------- */

  async function boot() {
    try {
      const session = await api('session');
      csrf = session.csrf;
      const payload = await api('admin/bootstrap');
      state.site = payload.site;
      state.projects = payload.projects || [];
      state.messages = payload.messages || [];
      state.stats = payload.stats || {};
      state.checks = payload.checks || {};
      state.integrations = payload.integrations || {};
      state.maxUpload = payload.max_upload || '';
      paintCounts();
      wireShell();
      renderRoute();
      window.addEventListener('hashchange', renderRoute);
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function paintCounts() {
    const projectsCount = $('[data-count-projects]');
    if (projectsCount) projectsCount.textContent = String(state.projects.length);
    const unread = $('[data-count-unread]');
    if (unread) {
      const n = state.messages.filter((m) => !m.read).length;
      unread.textContent = String(n);
      unread.hidden = n === 0;
    }
  }

  function wireShell() {
    document.addEventListener('click', (event) => {
      const sideOpen = event.target.closest('[data-side-open]');
      if (sideOpen) document.body.classList.add('side-open');
      const sideClose = event.target.closest('[data-side-close]');
      if (sideClose) document.body.classList.remove('side-open');

      if (event.target.closest('[data-nav]')) document.body.classList.remove('side-open');

      const logout = event.target.closest('[data-logout]');
      if (logout) {
        logout.disabled = true;
        api('logout').then(() => { location.href = `${base}/admin.php`; }).catch(() => { logout.disabled = false; });
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !$('[data-modal]').hidden) return;
      if (event.key === 'Escape' && state.drawer) closeDrawer();
      if (event.key === 'Escape') document.body.classList.remove('side-open');
    });

    $('[data-drawer-close]')?.addEventListener('click', closeDrawer);
    $('[data-drawer]')?.addEventListener('click', (event) => {
      if (event.target.closest('[data-drawer-close]')) closeDrawer();
    });

    document.addEventListener('change', (event) => {
      const input = event.target.closest('input[type="file"][data-upload]');
      if (input && input.files && input.files[0]) handleUpload(input);
    });

    document.addEventListener('click', (event) => {
      const captureBtn = event.target.closest('[data-capture]');
      if (captureBtn) runCapture(captureBtn);
      const removeMedia = event.target.closest('[data-remove-media]');
      if (removeMedia) removeProjectMedia(removeMedia.dataset.removeMedia);
      const removeGallery = event.target.closest('[data-remove-gallery]');
      if (removeGallery) removeGalleryImage(Number(removeGallery.dataset.removeGallery));
    });
  }

  /* ---------- Routing ---------- */

  function currentRoute() {
    const hash = (location.hash || '#overview').replace(/^#/, '');
    return hash || 'overview';
  }

  function renderRoute() {
    const route = currentRoute();
    const [group, key] = route.split('/');
    $$('.side__nav a').forEach((link) => {
      link.classList.toggle('is-active', link.getAttribute('href') === `#${route}`);
    });

    if (group === 'projects') return renderProjects();
    if (group === 'messages') return renderMessages();
    if (group === 'account') return renderAccount();
    if (group === 'content') return renderContent(key);
    return renderOverview();
  }

  function setTop(kicker, title, actions = '') {
    $('[data-view-kicker]').textContent = kicker;
    $('[data-view-title]').textContent = title;
    const box = $('[data-view-actions]');
    if (box) box.innerHTML = actions;
  }

  /* ---------- Overview ---------- */

  function renderOverview() {
    const s = state.stats;
    const checks = state.checks || {};
    const unread = state.messages.filter((m) => !m.read);
    setTop('Workspace', 'Overview', '<a class="btn btn--ghost btn--sm" href="' + esc(base + '/work') + '" target="_blank" rel="noopener">Open site ↗</a>');

    const readiness = [
      { ok: checks.portrait, label: 'Portrait image is in place', fix: '#content/profile', fixLabel: 'Profile' },
      { ok: checks.cv, label: 'CV PDF is available', fix: '#content/profile', fixLabel: 'Upload CV' },
      { ok: checks.og_image, label: 'Social sharing image exists', fix: '#content/seo', fixLabel: 'SEO' },
      { ok: checks.favicon && checks.manifest, label: 'Favicon and web manifest exist', fix: '', fixLabel: '' },
      { ok: checks.smtp, label: 'Contact form sends through SMTP', fix: '#content/email', fixLabel: 'Email delivery' },
      { ok: checks.uploads_writable && checks.data_writable, label: 'Uploads and data folders are writable', fix: '', fixLabel: '' },
    ];

    const featuredNote = checks.featured_count === 3
      ? 'Three projects are featured on the homepage.'
      : checks.featured_count === 0
        ? 'No featured projects yet — the homepage work section will be empty.'
        : `${checks.featured_count} featured project${checks.featured_count === 1 ? '' : 's'} — the homepage is designed for three.`;

    $('[data-view]').innerHTML = `
      <div class="stats">
        <div class="stat"><strong>${esc(s.published || 0)}</strong><span>Published</span><div class="stat__meta">${esc(s.projects || 0)} total projects</div></div>
        <div class="stat"><strong>${esc(s.featured || 0)}</strong><span>Featured</span><div class="stat__meta">${esc(featuredNote)}</div></div>
        <div class="stat"><strong>${esc((s.projects || 0) - (s.published || 0))}</strong><span>Drafts</span><div class="stat__meta">Hidden from the public site</div></div>
        <div class="stat"><strong>${esc(s.unread || 0)}</strong><span>Unread messages</span><div class="stat__meta">${esc(state.messages.length)} stored in total</div></div>
      </div>

      <div class="quick" style="margin-bottom:1.4rem">
        <button type="button" data-new-project><strong>New project</strong><span>Add a build and capture its screenshot</span></button>
        <button type="button" data-new-project data-focus-url><strong>Add from URL</strong><span>Analyse a live site and import its details</span></button>
        <a href="${esc(base)}/admin.php#messages"><strong>Read messages</strong><span>${esc(unread.length)} waiting for a reply</span></a>
        <a href="${esc(apiUrl('admin/export'))}"><strong>Download backup</strong><span>Projects and site content as JSON</span></a>
      </div>

      <div class="panel">
        <div class="panel__head"><h3>Launch readiness</h3><span class="hint">Checked against the current files</span></div>
        <div class="panel__body readiness">
          ${readiness.map((item) => `
            <div class="check ${item.ok ? 'is-ok' : 'is-warn'}">
              <span class="check__dot">${item.ok ? '✓' : '!'}</span>
              <span>${esc(item.label)}</span>
              ${item.fix ? `<em><a href="${esc(item.fix)}">${esc(item.fixLabel)}</a></em>` : `<em>${item.ok ? 'Ready' : 'Needs attention'}</em>`}
            </div>`).join('')}
        </div>
      </div>

      <div class="panel">
        <div class="panel__head"><h3>Latest messages</h3><a class="btn--link" href="#messages">All messages</a></div>
        <div class="panel__body">
          ${unread.length === 0
            ? '<p class="hint">No unread messages right now.</p>'
            : `<div class="msg-list">${unread.slice(0, 4).map((m) => `
                <button class="msg is-unread" type="button" data-open-message="${esc(m.id)}">
                  <span class="msg__dot"></span>
                  <span class="msg__name">${esc(m.name)} <span class="badge badge--draft">${esc(m.project_type || 'Enquiry')}</span></span>
                  <span class="msg__preview">${esc(excerpt(m.message, 110))}</span>
                  <span class="msg__date">${esc(fmtDate(m.created_at))}</span>
                </button>`).join('')}</div>`}
        </div>
      </div>
    `;

    $$('[data-new-project]').forEach((button) => {
      button.addEventListener('click', () => openProject(null, { focusUrl: button.hasAttribute('data-focus-url') }));
    });
    $$('[data-open-message]').forEach((button) => {
      button.addEventListener('click', () => openMessage(button.dataset.openMessage));
    });
  }

  /* ---------- Projects ---------- */

  function filteredProjects() {
    const q = state.ui.q.trim().toLowerCase();
    return state.projects.filter((p) => {
      if (state.ui.filter === 'published' && !p.published) return false;
      if (state.ui.filter === 'drafts' && p.published) return false;
      if (state.ui.filter === 'featured' && !p.featured) return false;
      if (!q) return true;
      return [p.title, p.category, p.platform, p.url, (p.tags || []).join(' ')].join(' ').toLowerCase().includes(q);
    });
  }

  function renderProjects() {
    setTop('Workspace', 'Projects', '<button class="btn btn--ink btn--sm" type="button" data-new-project>New project</button>');
    $('[data-view]').innerHTML = `
      <div class="toolbar">
        <label class="toolbar__search"><input class="inp" type="search" placeholder="Search projects, tags or URLs" data-project-search value="${esc(state.ui.q)}" aria-label="Search projects"></label>
        <div class="seg" data-project-filter>
          ${[['all', 'All'], ['published', 'Published'], ['drafts', 'Drafts'], ['featured', 'Featured']].map(([id, label]) => `<button type="button" class="${state.ui.filter === id ? 'is-on' : ''}" data-filter="${id}">${label}</button>`).join('')}
        </div>
      </div>
      <div class="plist" data-plist></div>
    `;

    $('[data-new-project]')?.addEventListener('click', () => openProject(null));
    $('[data-project-search]').addEventListener('input', (event) => {
      state.ui.q = event.target.value;
      paintProjects();
    });
    $$('[data-project-filter] button').forEach((button) => {
      button.addEventListener('click', () => {
        state.ui.filter = button.dataset.filter;
        $$('[data-project-filter] button').forEach((b) => b.classList.toggle('is-on', b === button));
        paintProjects();
      });
    });

    paintProjects();
    wireProjectList();
  }

  function paintProjects() {
    const list = $('[data-plist]');
    if (!list) return;
    const rows = filteredProjects();
    if (!rows.length) {
      list.innerHTML = `<div class="empty-state"><h3>Nothing matches that filter</h3><p>Try a different search term, or add a new project.</p><button class="btn btn--ink" type="button" data-new-project>New project</button></div>`;
      $('[data-new-project]', list)?.addEventListener('click', () => openProject(null));
      return;
    }
    list.innerHTML = rows.map((p) => {
      const cover = p.cover || p.after || p.before;
      return `
        <article class="prow ${p.published ? '' : 'is-draft'}" draggable="true" data-id="${esc(p.id)}">
          <span class="prow__grip" title="Drag to reorder">⋮⋮</span>
          <span class="prow__thumb">${cover ? `<img src="${esc(mediaUrl(cover))}" alt="" loading="lazy">` : ''}</span>
          <div class="prow__main">
            <div class="prow__title">${esc(p.title)} ${p.featured ? '<span class="badge badge--soon">Featured</span>' : ''} ${p.published ? '' : '<span class="badge badge--draft">Draft</span>'}</div>
            <div class="prow__sub">${esc(p.url || 'No URL')}</div>
          </div>
          <div class="prow__meta">${esc(categoryName(p.category))}<br>${esc(platformName(p.platform))}</div>
          <div class="prow__status">
            <select data-status aria-label="Project status">
              ${Object.entries(statusLabel).map(([id, label]) => `<option value="${id}" ${p.status === id ? 'selected' : ''}>${esc(label)}</option>`).join('')}
            </select>
          </div>
          <div class="prow__flags">
            <button class="flag ${p.published ? 'is-on' : ''}" type="button" data-toggle="published" title="${p.published ? 'Unpublish' : 'Publish'}">${p.published ? 'Live' : 'Draft'}</button>
            <button class="flag ${p.featured ? 'is-on' : ''}" type="button" data-toggle="featured" title="${p.featured ? 'Remove from featured' : 'Feature on homepage'}">★</button>
          </div>
          <div class="prow__actions">
            <button class="icon-btn" type="button" data-edit title="Edit project" aria-label="Edit ${esc(p.title)}">✎</button>
            <button class="icon-btn icon-btn--danger" type="button" data-delete title="Delete project" aria-label="Delete ${esc(p.title)}">✕</button>
          </div>
        </article>`;
    }).join('');
  }

  function wireProjectList() {
    const list = $('[data-plist]');
    if (!list) return;
    let dragId = null;

    list.addEventListener('click', async (event) => {
      const row = event.target.closest('.prow');
      if (!row) return;
      const project = state.projects.find((p) => p.id === row.dataset.id);
      if (!project) return;

      if (event.target.closest('[data-edit]')) return openProject(project);

      const toggle = event.target.closest('[data-toggle]');
      if (toggle) {
        const field = toggle.dataset.toggle;
        toggle.disabled = true;
        try {
          const res = await api('admin/toggle', { id: project.id, field });
          state.projects = res.projects;
          paintProjects();
          paintCounts();
          toast(field === 'published'
            ? (res.project.published ? 'Project published.' : 'Project hidden from the site.')
            : (res.project.featured ? 'Project featured on the homepage.' : 'Removed from featured.'));
        } catch (err) {
          toast(err.message, 'error');
          toggle.disabled = false;
        }
        return;
      }

      if (event.target.closest('[data-delete]')) {
        const ok = await confirmDialog({
          title: 'Delete this project?',
          body: `<p><strong>${esc(project.title)}</strong> will be removed from the portfolio, along with its uploaded screenshots.</p><p>This cannot be undone.</p>`,
          confirm: 'Delete project',
          danger: true,
        });
        if (!ok) return;
        try {
          const res = await api('admin/delete', { id: project.id });
          state.projects = res.projects;
          paintProjects();
          paintCounts();
          toast('Project deleted.');
        } catch (err) {
          toast(err.message, 'error');
        }
      }
    });

    list.addEventListener('change', async (event) => {
      const select = event.target.closest('[data-status]');
      if (!select) return;
      const row = select.closest('.prow');
      const project = state.projects.find((p) => p.id === row.dataset.id);
      if (!project) return;
      select.disabled = true;
      try {
        await saveProjectObject({ ...project, status: select.value });
        toast('Status updated.');
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        select.disabled = false;
      }
    });

    list.addEventListener('dragstart', (event) => {
      const row = event.target.closest('.prow');
      if (!row) return;
      dragId = row.dataset.id;
      row.classList.add('is-dragging');
      event.dataTransfer.effectAllowed = 'move';
      try { event.dataTransfer.setData('text/plain', dragId); } catch { /* ignore */ }
    });
    list.addEventListener('dragend', () => {
      dragId = null;
      $$('.prow', list).forEach((row) => row.classList.remove('is-dragging', 'is-over'));
    });
    list.addEventListener('dragover', (event) => {
      const row = event.target.closest('.prow');
      if (!row || !dragId || row.dataset.id === dragId) return;
      event.preventDefault();
      $$('.prow', list).forEach((r) => r.classList.toggle('is-over', r === row));
    });
    list.addEventListener('drop', async (event) => {
      const row = event.target.closest('.prow');
      if (!row || !dragId || row.dataset.id === dragId) return;
      event.preventDefault();
      const ids = $$('.prow', list).map((r) => r.dataset.id).filter((id) => id !== dragId);
      const targetIndex = ids.indexOf(row.dataset.id);
      ids.splice(targetIndex, 0, dragId);
      try {
        const res = await api('admin/reorder', { ids });
        state.projects = res.projects;
        paintProjects();
        toast('Order saved.');
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  async function saveProjectObject(project) {
    const res = await api('admin/project', project);
    state.projects = res.projects;
    paintProjects();
    paintCounts();
    return res.project;
  }

  /* ---------- Project drawer ---------- */

  const drawer = $('[data-drawer]');
  const drawerBody = $('[data-drawer-body]');

  function blankProject() {
    return {
      id: '', title: '', slug: '', url: '', category: (state.site.categories[0] || {}).id || 'informational',
      platform: 'wordpress', status: 'live', year: '', client: '', summary: '', overview: '',
      objectives: [], responsibilities: [], features: [], challenges: [], solutions: [],
      tags: [], tags_verified: false, featured: false, published: true,
      cover: '', scroll_image: '', gallery: [], before: '', after: '', before_notes: [],
    };
  }

  function openProject(project, opts = {}) {
    state.drawer = project ? JSON.parse(JSON.stringify(project)) : blankProject();
    const isNew = !project;
    $('[data-drawer-kicker]').textContent = isNew ? 'New project' : 'Editing';
    $('[data-drawer-title]').textContent = isNew ? 'Add a project' : (project.title || 'Edit project');
    drawerBody.innerHTML = projectForm(state.drawer, isNew);
    drawer.hidden = false;
    document.body.style.overflow = 'hidden';
    if (isNew) {
      setTimeout(() => {
        const url = $('input[name="url"]', drawerBody);
        if (url) { url.focus(); url.scrollIntoView({ block: 'center' }); }
      }, 120);
    }
    if (opts.focusUrl) $('input[name="url"]', drawerBody)?.focus();
    wireProjectForm();
  }

  function closeDrawer() {
    drawer.hidden = true;
    drawerBody.innerHTML = '';
    state.drawer = null;
    document.body.style.overflow = '';
  }

  function projectForm(p, isNew) {
    const categories = state.site.categories.map((c) => `<option value="${esc(c.id)}" ${p.category === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
    const platforms = state.site.platforms.filter((pl) => pl.enabled || pl.id === p.platform).map((pl) => `<option value="${esc(pl.id)}" ${p.platform === pl.id ? 'selected' : ''}>${esc(pl.name)}</option>`).join('');
    const statuses = Object.entries(statusLabel).map(([id, label]) => `<option value="${id}" ${p.status === id ? 'selected' : ''}>${esc(label)}</option>`).join('');

    return `
      <form data-project-form novalidate>
        <div class="form-block">
          <div class="section-label"><h3>Smart analysis</h3><span>Reads the live page</span></div>
          <div class="analyzer">
            <div class="analyzer__row">
              <input class="inp" type="url" name="analyze_url" value="${esc(p.url)}" placeholder="https://example.com" aria-label="Website URL to analyse">
              <button class="btn btn--ink" type="button" data-analyze>Analyse site</button>
            </div>
            <p class="hint" style="margin-top:0.5rem">Detects the real platform, theme, builders and plugins, and suggests a category. It never invents copy — you write the case study.</p>
            <div data-analyzer-result></div>
          </div>
        </div>

        <div class="form-block">
          <div class="section-label"><h3>Project basics</h3><span>Public details</span></div>
          <div class="grid-2">
            ${field('Project title', 'title', p.title, { required: true })}
            ${field('URL slug', 'slug', p.slug, { ph: 'created from the title if empty', hint: 'Used for /project/…' })}
            ${field('Website URL', 'url', p.url, { type: 'url', wide: true, ph: 'https://example.com' })}
            ${select('Category', 'category', categories)}
            ${select('Platform', 'platform', platforms)}
            ${select('Status', 'status', statuses)}
            ${field('Year', 'year', p.year, { ph: '2024' })}
            ${field('Client', 'client', p.client, { ph: 'Optional — only if accurate' })}
            ${textarea('Short summary', 'summary', p.summary, { wide: true, rows: 3, ph: 'One or two sentences shown on cards and in search results.' })}
          </div>
          <div class="form-actions" style="margin-top:1rem">
            ${switchField('Published on the site', 'published', p.published)}
            ${switchField('Featured on the homepage', 'featured', p.featured)}
          </div>
        </div>

        <div class="form-block">
          <div class="section-label"><h3>Case study</h3><span>Write in your own words</span></div>
          <div class="grid-2">
            ${textarea('Overview', 'overview', p.overview, { wide: true, rows: 4, ph: 'What the business needed, in plain language.' })}
            ${textarea('Objectives', 'objectives', (p.objectives || []).join('\n'), { rows: 5, ph: 'One objective per line' })}
            ${textarea('My responsibilities', 'responsibilities', (p.responsibilities || []).join('\n'), { rows: 5, ph: 'One responsibility per line' })}
            ${textarea('Main features', 'features', (p.features || []).join('\n'), { rows: 5, ph: 'One feature per line' })}
            ${textarea('Challenges', 'challenges', (p.challenges || []).join('\n'), { rows: 5, ph: 'One challenge per line' })}
            ${textarea('What I implemented', 'solutions', (p.solutions || []).join('\n'), { rows: 5, ph: 'One solution per line' })}
            ${textarea('Before / after notes', 'before_notes', (p.before_notes || []).join('\n'), { wide: true, rows: 3, ph: 'Only for real before/after pairs — one improvement per line.' })}
            ${field('Technology tags', 'tags', (p.tags || []).join(', '), { wide: true, ph: 'WordPress, WooCommerce, Elementor', hint: 'Comma separated' })}
          </div>
          <div class="form-actions" style="margin-top:1rem">
            ${switchField('These technologies were verified on the live site', 'tags_verified', p.tags_verified)}
          </div>
        </div>

        <div class="form-block">
          <div class="section-label"><h3>Media</h3><span>Saved immediately</span></div>
          <div data-media>${mediaMarkup(p)}</div>
        </div>

        <div class="drawer__foot">
          <button class="btn btn--ink" type="submit">${isNew ? 'Create project' : 'Save changes'}</button>
          ${!isNew ? `<a class="btn btn--ghost btn--sm" href="${esc(base)}/project/${esc(p.slug)}" target="_blank" rel="noopener">View case study ↗</a>` : ''}
          <span class="spacer" style="flex:1"></span>
          ${!isNew ? '<button class="btn btn--danger btn--sm" type="button" data-delete-project>Delete</button>' : ''}
        </div>
      </form>`;
  }

  function mediaMarkup(p) {
    const box = (label, fieldName, value, extra = '') => `
      <div class="media-box">
        <div class="media-box__stage">${value ? `<img src="${esc(mediaUrl(value))}" alt="">` : `<span>${esc(label)}<br>No image yet</span>`}</div>
        <div class="media-box__foot">
          <strong>${esc(label)}</strong>
          <label class="icon-btn upload-btn" title="Upload ${esc(label)}">↑<input type="file" accept="image/*" data-upload="${esc(fieldName)}" aria-label="Upload ${esc(label)}"></label>
          ${extra}
          ${value ? `<button class="icon-btn icon-btn--danger" type="button" data-remove-media="${esc(fieldName)}" title="Remove" aria-label="Remove ${esc(label)}">✕</button>` : ''}
        </div>
      </div>`;

    const captureBtn = (variant, label) => `<button class="icon-btn" type="button" data-capture="${variant}" title="${label}" aria-label="${label}">◎</button>`;

    return `
      <div class="media-grid">
        ${box('Cover', 'cover', p.cover, captureBtn('cover', 'Capture cover screenshot'))}
        ${box('Hover scroll', 'scroll_image', p.scroll_image, captureBtn('scroll', 'Capture full page'))}
        ${box('Before', 'before', p.before)}
        ${box('After', 'after', p.after)}
      </div>
      <p class="hint" style="margin-top:0.7rem">Cover and hover images appear on the site. Before/after only shows when both images are present.</p>
      <div class="section-label" style="margin-top:1.4rem"><h3 style="font-size:0.95rem">Gallery</h3><span>${(p.gallery || []).length} of 12</span></div>
      <div class="gallery-grid">
        ${(p.gallery || []).map((image, i) => `<div class="gallery-item"><img src="${esc(mediaUrl(image))}" alt=""><button type="button" data-remove-gallery="${i}" aria-label="Remove gallery image">✕</button></div>`).join('')}
        <label class="gallery-item upload-btn" style="display:grid;place-items:center;cursor:pointer;border-style:dashed">
          <span class="hint" style="text-align:center;padding:0.6rem">+ Add image</span>
          <input type="file" accept="image/*" data-upload="gallery" aria-label="Add gallery image">
        </label>
      </div>`;
  }

  function field(label, name, value = '', opts = {}) {
    return `<label class="f${opts.wide ? ' f--wide' : ''}">
      <span>${esc(label)}${opts.required ? ' <em>required</em>' : ''}${opts.hint ? `<em>${esc(opts.hint)}</em>` : ''}</span>
      <input type="${opts.type || 'text'}" name="${esc(name)}" value="${esc(value)}" ${opts.ph ? `placeholder="${esc(opts.ph)}"` : ''} ${opts.required ? 'required' : ''}>
    </label>`;
  }

  function textarea(label, name, value = '', opts = {}) {
    return `<label class="f${opts.wide ? ' f--wide' : ''}">
      <span>${esc(label)}${opts.hint ? `<em>${esc(opts.hint)}</em>` : ''}</span>
      <textarea name="${esc(name)}" rows="${opts.rows || 4}" ${opts.ph ? `placeholder="${esc(opts.ph)}"` : ''}>${esc(value)}</textarea>
    </label>`;
  }

  function select(label, name, optionsHTML) {
    return `<label class="f"><span>${esc(label)}</span><select name="${esc(name)}">${optionsHTML}</select></label>`;
  }

  function switchField(label, name, checked) {
    return `<label class="switch"><input type="checkbox" name="${esc(name)}" ${checked ? 'checked' : ''}><i></i>${esc(label)}</label>`;
  }

  function readProjectForm() {
    const form = $('[data-project-form]');
    const data = Object.fromEntries(new FormData(form).entries());
    return {
      ...state.drawer,
      title: data.title || '',
      slug: data.slug || '',
      url: data.url || '',
      category: data.category,
      platform: data.platform,
      status: data.status,
      year: data.year || '',
      client: data.client || '',
      summary: data.summary || '',
      overview: data.overview || '',
      objectives: lines(data.objectives),
      responsibilities: lines(data.responsibilities),
      features: lines(data.features),
      challenges: lines(data.challenges),
      solutions: lines(data.solutions),
      before_notes: lines(data.before_notes),
      tags: tagsOf(data.tags),
      tags_verified: data.tags_verified === 'on',
      featured: data.featured === 'on',
      published: data.published === 'on',
    };
  }

  function wireProjectForm() {
    const form = $('[data-project-form]');
    if (!form) return;

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = $('button[type="submit"]', form);
      busy(button, true, 'Saving');
      try {
        const project = readProjectForm();
        const res = await api('admin/project', project);
        state.projects = res.projects;
        state.drawer = res.project;
        paintProjects();
        paintCounts();
        $('[data-drawer-title]').textContent = res.project.title;
        $('[data-drawer-kicker]').textContent = 'Editing';
        form.outerHTML = projectForm(res.project, false);
        wireProjectForm();
        toast('Project saved.');
      } catch (err) {
        toast(err.message, 'error');
        busy(button, false);
      }
    });

    $('[data-analyze]', form)?.addEventListener('click', async (event) => {
      const button = event.currentTarget;
      const url = $('input[name="analyze_url"]', form).value.trim();
      if (!url) return toast('Paste the website URL first.', 'error');
      busy(button, true, 'Analysing');
      try {
        const result = await api('admin/analyze', { url });
        $('[data-analyzer-result]', form).innerHTML = analysisMarkup(result);
        $('[data-apply-analysis]', form)?.addEventListener('click', () => applyAnalysis(result));
        toast('Site analysed.');
      } catch (err) {
        $('[data-analyzer-result]', form).innerHTML = `<p class="hint" style="color:#a03e2a;margin-top:0.7rem">${esc(err.message)}</p>`;
      } finally {
        busy(button, false);
      }
    });

    $('[data-delete-project]', form)?.addEventListener('click', async () => {
      const id = state.drawer?.id;
      if (!id) return;
      const ok = await confirmDialog({ title: 'Delete this project?', body: '<p>The project and its uploaded images will be removed. This cannot be undone.</p>', confirm: 'Delete project', danger: true });
      if (!ok) return;
      try {
        const res = await api('admin/delete', { id });
        state.projects = res.projects;
        paintProjects();
        paintCounts();
        closeDrawer();
        toast('Project deleted.');
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  function analysisMarkup(a) {
    const detected = a.detected || {};
    const stack = [detected.generator, detected.theme, ...(detected.builders || []), ...(detected.plugins || [])].filter(Boolean);
    return `
      <div class="analyzer__result">
        <div class="section-label" style="margin:0.9rem 0 0.6rem"><h3 style="font-size:0.95rem">${esc(a.title)}</h3><span>${detected.wordpress ? 'WordPress detected' : 'Platform not confirmed'}</span></div>
        <p class="hint">${esc(a.description || 'No meta description — write the summary yourself.')}</p>
        <div class="analyzer__chips">
          <span class="chip">${esc(categoryName(a.category))}</span>
          ${a.platform ? `<span class="chip">${esc(platformName(a.platform))}</span>` : ''}
          ${(detected.builders || []).map((b) => `<span class="chip">${esc(b)}</span>`).join('')}
          ${a.tags?.length ? '' : '<span class="chip chip--warn">No technologies verified</span>'}
        </div>
        <div class="analyzer__facts">
          <span><b>Theme:</b> ${esc(detected.theme || '—')}</span>
          <span><b>Language:</b> ${esc((detected.lang || '—').toUpperCase())}${detected.dir ? ` · ${esc(detected.dir)}` : ''}</span>
          <span><b>WooCommerce:</b> ${detected.woocommerce ? 'Yes' : 'Not detected'}</span>
          <span><b>Links found:</b> ${esc(detected.links ?? '—')}</span>
        </div>
        ${stack.length ? `<div class="analyzer__facts" style="margin-top:0.5rem"><span style="grid-column:1/-1"><b>Detected stack:</b> ${esc(stack.join(' · '))}</span></div>` : ''}
        <div class="form-actions" style="margin-top:0.9rem">
          <button class="btn btn--ink btn--sm" type="button" data-apply-analysis>Use these details</button>
          <span class="hint">Fills the title, category, summary and verified tags. The case study text stays yours.</span>
        </div>
      </div>`;
  }

  function applyAnalysis(a) {
    const form = $('[data-project-form]');
    if (!form) return;
    const set = (name, value) => {
      const el = form.elements[name];
      if (el) el.value = value;
    };
    set('url', a.url || form.elements.url.value);
    if (!form.elements.title.value.trim()) set('title', a.title || '');
    if (!form.elements.slug.value.trim()) set('slug', slugify(a.title || ''));
    if (a.category && form.elements.category) form.elements.category.value = a.category;
    if (a.platform && form.elements.platform) {
      const exists = Array.from(form.elements.platform.options).some((o) => o.value === a.platform);
      if (exists) form.elements.platform.value = a.platform;
    }
    if (!form.elements.summary.value.trim() && a.description) {
      form.elements.summary.value = a.description.slice(0, 300);
    }
    if (a.tags?.length) {
      form.elements.tags.value = a.tags.join(', ');
      form.elements.tags_verified.checked = true;
    }
    toast('Details applied — review them, then save.');
  }

  function slugify(value) {
    return String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'project';
  }

  function refreshMedia() {
    const holder = $('[data-media]');
    if (!holder || !state.drawer) return;
    holder.innerHTML = mediaMarkup(state.drawer);
  }

  function syncProject(project) {
    const index = state.projects.findIndex((p) => p.id === project.id);
    if (index >= 0) state.projects[index] = project;
    else state.projects.push(project);
    paintProjects();
    paintCounts();
  }

  async function ensureSaved() {
    if (state.drawer?.id) return true;
    const project = readProjectForm();
    if (!project.title.trim()) {
      toast('Add a project title first.', 'error');
      return false;
    }
    const res = await api('admin/project', project);
    state.projects = res.projects;
    state.drawer = res.project;
    paintProjects();
    paintCounts();
    $('[data-drawer-title]').textContent = res.project.title;
    $('[data-drawer-kicker]').textContent = 'Editing';
    const form = $('[data-project-form]');
    if (form) {
      const isNewBtn = $('button[type="submit"]', form);
      if (isNewBtn) isNewBtn.textContent = 'Save changes';
    }
    return true;
  }

  async function handleUpload(input) {
    const kind = input.dataset.upload;
    const file = input.files[0];
    const box = input.closest('.upload-btn');
    box?.classList.add('is-loading');
    try {
      if (kind === 'cv') {
        const fd = new FormData();
        fd.append('file', file);
        const res = await api('admin/cv', fd);
        state.site.profile.cv = res.path;
        const target = $('[data-cv-name]');
        if (target) target.textContent = res.path.split('/').pop();
        toast('CV uploaded.');
        return;
      }
      if (kind === 'portrait' || kind === 'og') {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('variant', 'cover');
        const res = await api('admin/upload', fd);
        const path = res.image.path;
        if (kind === 'portrait') {
          state.site.profile.portrait = path;
          const hidden = $('input[name="portrait"]');
          if (hidden) hidden.value = path;
          const preview = $('[data-portrait-preview]');
          if (preview) preview.src = mediaUrl(path);
        } else {
          state.site.seo.og_image = path;
          const hidden = $('input[name="og_image"]');
          if (hidden) hidden.value = path;
          const preview = $('[data-og-preview]');
          if (preview) preview.src = mediaUrl(path);
        }
        toast('Image uploaded — save the section to publish it.');
        return;
      }

      if (!state.drawer) return;
      const saved = await ensureSaved();
      if (!saved) return;
      const fd = new FormData();
      fd.append('file', file);
      fd.append('project_id', state.drawer.id);
      fd.append('field', kind === 'gallery' ? 'gallery' : kind);
      fd.append('variant', kind === 'scroll_image' ? 'scroll' : 'cover');
      const res = await api('admin/upload', fd);
      if (res.project) {
        state.drawer = res.project;
        syncProject(res.project);
        refreshMedia();
      }
      toast('Image uploaded.');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      box?.classList.remove('is-loading');
      input.value = '';
    }
  }

  async function runCapture(button) {
    if (!state.drawer) return;
    if (!state.drawer.url) return toast('Add the website URL first.', 'error');
    const saved = await ensureSaved();
    if (!saved) return;
    busy(button, true, '');
    try {
      const res = await api('admin/capture', { id: state.drawer.id, variant: button.dataset.capture });
      state.drawer = res.project;
      syncProject(res.project);
      refreshMedia();
      toast('Screenshot captured.');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      busy(button, false);
    }
  }

  async function removeProjectMedia(field) {
    if (!state.drawer) return;
    state.drawer = { ...state.drawer, ...readProjectForm() };
    state.drawer[field] = '';
    try {
      const res = await api('admin/project', state.drawer);
      state.projects = res.projects;
      state.drawer = res.project;
      syncProject(res.project);
      refreshMedia();
      toast('Image removed.');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function removeGalleryImage(index) {
    if (!state.drawer) return;
    state.drawer = { ...state.drawer, ...readProjectForm() };
    state.drawer.gallery = (state.drawer.gallery || []).filter((_, i) => i !== index);
    try {
      const res = await api('admin/project', state.drawer);
      state.projects = res.projects;
      state.drawer = res.project;
      syncProject(res.project);
      refreshMedia();
      toast('Gallery image removed.');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  /* ---------- Messages ---------- */

  function renderMessages() {
    setTop('Workspace', 'Messages', '');
    $('[data-view]').innerHTML = `
      <div class="view-head">
        <div>
          <h2>Enquiries</h2>
          <p>Submissions from the contact form are stored here even if email delivery fails. Reply directly by email or WhatsApp.</p>
        </div>
      </div>
      <div class="msg-list" data-msg-list></div>
    `;
    paintMessages();
  }

  function paintMessages() {
    const list = $('[data-msg-list]');
    if (!list) return;
    if (!state.messages.length) {
      list.innerHTML = '<div class="empty-state"><h3>No messages yet</h3><p>Enquiries sent through the contact form will appear here.</p></div>';
      return;
    }
    list.innerHTML = state.messages.map((m) => `
      <button class="msg ${m.read ? '' : 'is-unread'}" type="button" data-message="${esc(m.id)}">
        <span class="msg__dot"></span>
        <span>
          <span class="msg__name">${esc(m.name)} ${m.company ? `<span class="badge">${esc(m.company)}</span>` : ''}</span>
          <span class="msg__email">${esc(m.email)}</span>
        </span>
        <span class="msg__preview">${esc(excerpt(m.message, 140))}</span>
        <span class="msg__date">${esc(fmtDate(m.created_at))}${m.delivery === 'failed' ? '<br><span class="badge badge--warn">Email failed</span>' : ''}</span>
      </button>`).join('');

    list.querySelectorAll('[data-message]').forEach((button) => {
      button.addEventListener('click', () => openMessage(button.dataset.message));
    });
  }

  async function openMessage(id) {
    const msg = state.messages.find((m) => m.id === id);
    if (!msg) return;
    if (!msg.read) {
      try {
        const res = await api('admin/message', { id, action: 'read' });
        state.messages = res.messages;
        paintMessages();
        paintCounts();
        msg.read = true;
      } catch (err) {
        toast(err.message, 'error');
      }
    }
    const modal = $('[data-modal]');
    const panel = $('.modal__panel', modal);
    panel.classList.add('modal__panel--wide');
    $('[data-modal-title]').textContent = msg.name;
    $('[data-modal-body]').innerHTML = `
      <div class="msg-detail">
        <dl class="msg-detail__meta">
          <div><dt>Email</dt><dd><a href="mailto:${esc(msg.email)}">${esc(msg.email)}</a></dd></div>
          <div><dt>Project type</dt><dd>${esc(msg.project_type || '—')}</dd></div>
          <div><dt>Budget</dt><dd>${esc(msg.budget || '—')}</dd></div>
          <div><dt>Received</dt><dd>${esc(fmtDateTime(msg.created_at))}</dd></div>
          <div><dt>Company</dt><dd>${esc(msg.company || '—')}</dd></div>
          <div><dt>Delivery</dt><dd>${esc(msg.delivery === 'failed' ? 'Stored, email failed' : 'Sent by ' + (msg.delivery || 'email'))}</dd></div>
        </dl>
        <div class="msg-detail__body">${esc(msg.message)}</div>
        <div class="msg-detail__actions">
          <a class="btn btn--ink btn--sm" href="mailto:${esc(msg.email)}?subject=${encodeURIComponent('Re: your project enquiry')}">Reply by email</a>
          <button class="btn btn--danger btn--sm" type="button" data-delete-message="${esc(msg.id)}">Delete message</button>
        </div>
      </div>`;
    modal.hidden = false;

    const closeModal = () => {
      modal.hidden = true;
      panel.classList.remove('modal__panel--wide');
      $('[data-modal-cancel]').textContent = 'Cancel';
      $('[data-modal-confirm]').hidden = false;
      $('[data-modal-cancel]').onclick = null;
      $('[data-modal-close]').onclick = null;
    };
    $('[data-modal-cancel]').textContent = 'Close';
    $('[data-modal-confirm]').hidden = true;
    $('[data-modal-cancel]').onclick = closeModal;
    $('[data-modal-close]').onclick = closeModal;

    $('[data-delete-message]')?.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Delete this message?', body: '<p>The enquiry will be removed permanently.</p>', confirm: 'Delete', danger: true });
      if (!ok) {
        openMessage(id);
        return;
      }
      try {
        const res = await api('admin/message', { id, action: 'delete' });
        state.messages = res.messages;
        paintMessages();
        paintCounts();
        modal.hidden = true;
        panel.classList.remove('modal__panel--wide');
        $('[data-modal-confirm]').hidden = false;
        $('[data-modal-cancel]').textContent = 'Cancel';
        toast('Message deleted.');
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  /* ---------- Content editors ---------- */

  const contentMeta = {
    profile: ['Profile', 'Name, role, contact details, portrait and CV.'],
    hero: ['Hero', 'The first screen on the homepage.'],
    about: ['About', 'Headline, facts, quote and highlight figures.'],
    services: ['Services', 'The services listed on the homepage.'],
    expertise: ['Expertise', 'Skill groups and honest proficiency levels.'],
    workflow: ['Workflow', 'The five-step process shown on the homepage.'],
    cta: ['Calls to action', 'Business and recruiter cards.'],
    categories: ['Categories & platforms', 'How projects are grouped and filtered.'],
    contact: ['Contact form', 'Section copy and the options in the form.'],
    seo: ['SEO', 'Titles, description and the social sharing image.'],
    email: ['Email delivery', 'SMTP settings used for contact form notifications.'],
    settings: ['Site settings', 'Homepage behaviour and analytics.'],
  };

  function renderContent(section) {
    const meta = contentMeta[section];
    if (!meta) {
      location.hash = '#overview';
      return;
    }
    setTop('Site content', meta[0], '');
    const renderers = {
      profile: profileForm, hero: heroForm, about: aboutForm, services: servicesForm,
      expertise: expertiseForm, workflow: workflowForm, cta: ctaForm, categories: categoriesForm,
      contact: contactForm, seo: seoForm, email: emailForm, settings: settingsForm,
    };
    $('[data-view]').innerHTML = `
      <div class="view-head">
        <div>
          <h2>${esc(meta[0])}</h2>
          <p>${esc(meta[1])}</p>
        </div>
      </div>
      ${renderers[section]()}
    `;
    wireContent(section);
  }

  function profileForm() {
    const p = state.site.profile;
    return `
      <form data-section-form="profile" class="panel">
        <div class="panel__body">
          <div class="section-label"><h3>Identity</h3><span>Shown across the site</span></div>
          <div class="grid-2">
            ${field('Full name', 'name', p.name, { required: true })}
            ${field('Short name', 'short_name', p.short_name, { ph: 'Used in the footer wordmark' })}
            ${field('Role', 'role', p.role)}
            ${field('Location', 'location', p.location)}
            ${field('Tagline', 'tagline', p.tagline, { wide: true })}
            ${textarea('Intro', 'intro', p.intro, { wide: true, rows: 3 })}
            ${field('About headline', 'about_headline', p.about_headline, { wide: true })}
            ${textarea('About body', 'about_body', p.about_body, { wide: true, rows: 5, hint: 'Blank line between paragraphs' })}
            ${field('Years of experience', 'experience_years', p.experience_years, { type: 'number' })}
          </div>
        </div>

        <div class="panel__body" style="border-top:1px solid var(--line)">
          <div class="section-label"><h3>Contact</h3><span>Used by the header and contact section</span></div>
          <div class="grid-2">
            ${field('Email', 'email', p.email, { type: 'email', required: true })}
            ${field('WhatsApp number', 'whatsapp', p.whatsapp)}
            ${field('WhatsApp link', 'whatsapp_url', p.whatsapp_url, { wide: true, type: 'url' })}
            ${field('Availability label', 'availability_text', p.availability_text)}
          </div>
          <div class="form-actions" style="margin-top:0.9rem">${switchField('Show as available for work', 'available', p.available)}</div>
        </div>

        <div class="panel__body" style="border-top:1px solid var(--line)">
          <div class="section-label"><h3>Portrait &amp; CV</h3><span>Files</span></div>
          <div class="grid-2">
            <div>
              <span class="f"><span>Portrait</span></span>
              <div class="media-box" style="margin-top:0.4rem">
                <div class="media-box__stage"><img data-portrait-preview src="${esc(mediaUrl(p.portrait))}" alt=""></div>
                <div class="media-box__foot">
                  <strong>${esc(p.portrait.split('/').pop() || 'No image')}</strong>
                  <label class="icon-btn upload-btn" title="Upload portrait">↑<input type="file" accept="image/*" data-upload="portrait" aria-label="Upload portrait"></label>
                </div>
              </div>
              <input type="hidden" name="portrait" value="${esc(p.portrait)}">
              <p class="hint" style="margin-top:0.4rem">Upload, then save this section. Use a sharp, well-lit portrait.</p>
            </div>
            <div>
              <span class="f"><span>CV (PDF)</span></span>
              <div class="media-box" style="margin-top:0.4rem">
                <div class="media-box__stage" style="aspect-ratio:auto;min-height:120px;padding:1rem;text-align:center">
                  <span>Current file<br><strong data-cv-name style="color:var(--ink)">${esc(p.cv.split('/').pop() || 'none')}</strong></span>
                </div>
                <div class="media-box__foot">
                  <strong>PDF</strong>
                  <label class="icon-btn upload-btn" title="Upload CV">↑<input type="file" accept="application/pdf" data-upload="cv" aria-label="Upload CV"></label>
                  ${p.cv ? `<a class="icon-btn" href="${esc(mediaUrl(p.cv))}" target="_blank" rel="noopener" title="Open CV">↗</a>` : ''}
                </div>
              </div>
              <input type="hidden" name="cv" value="${esc(p.cv)}">
              <p class="hint" style="margin-top:0.4rem">Uploading replaces the file immediately.</p>
            </div>
          </div>
        </div>

        <div class="panel__body" style="border-top:1px solid var(--line)">
          <div class="section-label"><h3>Social links</h3><span>Optional</span></div>
          <div class="list-editor" data-socials>
            ${(p.socials || []).map((s) => socialRow(s.label, s.url)).join('')}
          </div>
          <button class="btn btn--ghost btn--sm list-add" type="button" data-add-social style="margin-top:0.7rem">+ Add link</button>
        </div>

        <div class="panel__foot"><button class="btn btn--ink" type="submit">Save profile</button></div>
      </form>`;
  }

  function socialRow(label = '', url = '') {
    return `<div class="list-row" style="grid-template-columns:150px minmax(0,1fr) 28px">
      <input class="inp" name="social_label" placeholder="LinkedIn" value="${esc(label)}" aria-label="Link label">
      <input class="inp" name="social_url" placeholder="https://…" value="${esc(url)}" aria-label="Link URL">
      <button class="list-row__remove" type="button" data-remove-row aria-label="Remove link">✕</button>
    </div>`;
  }

  function heroForm() {
    const h = state.site.hero;
    return `
      <form data-section-form="hero" class="panel">
        <div class="panel__body">
          <div class="section-label"><h3>Hero copy</h3><span>Homepage only</span></div>
          <div class="grid-2">
            ${field('Eyebrow', 'eyebrow', h.eyebrow, { wide: true })}
            ${textarea('Headline', 'headline', h.headline, { wide: true, rows: 3 })}
          </div>
          <div class="section-label" style="margin-top:1.6rem"><h3>Stat line</h3><span>Three short facts</span></div>
          <div class="grid-3" data-meta>
            ${(h.meta || []).map((m) => metaRow(m.label, m.sub)).join('')}
          </div>
          <button class="btn btn--ghost btn--sm list-add" type="button" data-add-meta style="margin-top:0.7rem">+ Add fact</button>
          <p class="hint" style="margin-top:0.7rem">Keep these factual. They appear directly under the hero buttons.</p>
        </div>
        <div class="panel__foot"><button class="btn btn--ink" type="submit">Save hero</button></div>
      </form>`;
  }

  function metaRow(label = '', sub = '') {
    return `<div class="list-row" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr) 28px">
      <input class="inp" name="meta_label" placeholder="2 Years" value="${esc(label)}" aria-label="Fact">
      <input class="inp" name="meta_sub" placeholder="of experience" value="${esc(sub)}" aria-label="Fact detail">
      <button class="list-row__remove" type="button" data-remove-row aria-label="Remove fact">✕</button>
    </div>`;
  }

  function aboutForm() {
    const a = state.site.about;
    return `
      <form data-section-form="about" class="panel">
        <div class="panel__body">
          <div class="section-label"><h3>Quote</h3><span>One sentence</span></div>
          ${textarea('Pull quote', 'quote', a.quote, { rows: 3 })}
          <div class="section-label" style="margin-top:1.6rem"><h3>Expertise rows</h3><span>Shown under the about copy</span></div>
          <div class="list-editor" data-facts>
            ${(a.facts || []).map((f) => factRow(f.label, f.detail)).join('')}
          </div>
          <button class="btn btn--ghost btn--sm list-add" type="button" data-add-fact style="margin-top:0.7rem">+ Add row</button>
          <div class="section-label" style="margin-top:1.8rem"><h3>Highlight figures</h3><span>Short numbers or labels</span></div>
          <div class="grid-3" data-highlights>
            ${(a.highlights || []).map((h) => highlightRow(h.value, h.label)).join('')}
          </div>
          <button class="btn btn--ghost btn--sm list-add" type="button" data-add-highlight style="margin-top:0.7rem">+ Add figure</button>
        </div>
        <div class="panel__foot"><button class="btn btn--ink" type="submit">Save about</button></div>
      </form>`;
  }

  function factRow(label = '', detail = '') {
    return `<div class="list-row" style="grid-template-columns:220px minmax(0,1fr) 28px">
      <input class="inp" name="fact_label" placeholder="WordPress Development" value="${esc(label)}" aria-label="Row title">
      <input class="inp" name="fact_detail" placeholder="Themes, builders and custom fields." value="${esc(detail)}" aria-label="Row detail">
      <button class="list-row__remove" type="button" data-remove-row aria-label="Remove row">✕</button>
    </div>`;
  }

  function highlightRow(value = '', label = '') {
    return `<div class="list-row" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr) 28px">
      <input class="inp" name="highlight_value" placeholder="2 Years" value="${esc(value)}" aria-label="Figure">
      <input class="inp" name="highlight_label" placeholder="Experience" value="${esc(label)}" aria-label="Figure label">
      <button class="list-row__remove" type="button" data-remove-row aria-label="Remove figure">✕</button>
    </div>`;
  }

  function servicesForm() {
    return `
      <form data-section-form="services" class="panel">
        <div class="panel__body">
          <div class="section-label"><h3>Services</h3><span>${state.site.services.length} listed</span></div>
          <div class="list-editor" data-services>
            ${state.site.services.map((s) => serviceRow(s.title, s.text)).join('')}
          </div>
          <button class="btn btn--ghost btn--sm list-add" type="button" data-add-service style="margin-top:0.7rem">+ Add service</button>
          <p class="hint" style="margin-top:0.7rem">Only list services you can genuinely deliver.</p>
        </div>
        <div class="panel__foot"><button class="btn btn--ink" type="submit">Save services</button></div>
      </form>`;
  }

  function serviceRow(title = '', text = '') {
    return `<div class="list-row" style="grid-template-columns:240px minmax(0,1fr) 28px;align-items:start">
      <input class="inp" name="service_title" placeholder="WordPress Development" value="${esc(title)}" aria-label="Service title">
      <textarea class="inp" name="service_text" rows="2" placeholder="One or two clear sentences." aria-label="Service description">${esc(text)}</textarea>
      <button class="list-row__remove" type="button" data-remove-row aria-label="Remove service">✕</button>
    </div>`;
  }

  function expertiseForm() {
    return `
      <form data-section-form="expertise" class="panel">
        <div class="panel__body">
          <div class="section-label"><h3>Skill groups</h3><span>Levels: core · working · familiar</span></div>
          <div data-groups>
            ${state.site.skill_groups.map((g) => skillGroup(g)).join('')}
          </div>
          <button class="btn btn--ghost btn--sm" type="button" data-add-group style="margin-top:0.7rem">+ Add group</button>
          <p class="hint" style="margin-top:0.8rem">“Familiar” is shown differently on the site — use it honestly for tools you have touched but not mastered.</p>
        </div>
        <div class="panel__foot"><button class="btn btn--ink" type="submit">Save expertise</button></div>
      </form>`;
  }

  function skillGroup(group = { title: '', note: '', items: [] }) {
    return `<div class="skill-editor" data-group>
      <div class="skill-editor__head">
        <input class="inp" name="group_title" value="${esc(group.title)}" placeholder="Group title" aria-label="Group title">
        <input class="inp" name="group_note" value="${esc(group.note || '')}" placeholder="Short note" aria-label="Group note">
        <button class="list-row__remove" type="button" data-remove-group aria-label="Remove group">✕</button>
      </div>
      <div class="skill-editor__rows" data-items>
        ${(group.items || []).map((item) => skillItem(item)).join('')}
      </div>
      <div style="padding:0 0.8rem 0.8rem"><button class="btn btn--ghost btn--sm" type="button" data-add-item>+ Add skill</button></div>
    </div>`;
  }

  function skillItem(item = { name: '', level: 'working' }) {
    return `<div class="skill-editor__row">
      <input class="inp" name="item_name" value="${esc(item.name)}" placeholder="Skill" aria-label="Skill">
      <select class="inp" name="item_level" aria-label="Level">
        ${['core', 'working', 'familiar'].map((lvl) => `<option value="${lvl}" ${item.level === lvl ? 'selected' : ''}>${lvl}</option>`).join('')}
      </select>
      <button class="list-row__remove" type="button" data-remove-row aria-label="Remove skill">✕</button>
    </div>`;
  }

  function workflowForm() {
    return `
      <form data-section-form="workflow" class="panel">
        <div class="panel__body">
          <div class="section-label"><h3>Workflow</h3><span>Displayed as numbered steps</span></div>
          <div class="list-editor" data-workflow>
            ${state.site.workflow.map((w) => workflowRow(w)).join('')}
          </div>
          <button class="btn btn--ghost btn--sm list-add" type="button" data-add-step style="margin-top:0.7rem">+ Add step</button>
        </div>
        <div class="panel__foot"><button class="btn btn--ink" type="submit">Save workflow</button></div>
      </form>`;
  }

  function workflowRow(step = { no: '', title: '', text: '' }) {
    return `<div class="list-row" style="grid-template-columns:60px 220px minmax(0,1fr) 28px;align-items:start">
      <input class="inp" name="step_no" value="${esc(step.no)}" placeholder="01" aria-label="Step number">
      <input class="inp" name="step_title" value="${esc(step.title)}" placeholder="Discovery" aria-label="Step title">
      <textarea class="inp" name="step_text" rows="2" placeholder="What happens in this step." aria-label="Step description">${esc(step.text)}</textarea>
      <button class="list-row__remove" type="button" data-remove-row aria-label="Remove step">✕</button>
    </div>`;
  }

  function ctaForm() {
    const c = state.site.cta;
    const card = (key, label) => `
      <div class="panel" style="margin-top:1.1rem">
        <div class="panel__head"><h3>${esc(label)}</h3><span class="hint">${key === 'business' ? 'Links to the contact section' : 'Links to the CV'}</span></div>
        <div class="panel__body grid-2">
          ${field('Eyebrow', `${key}_eyebrow`, c[key].eyebrow)}
          ${field('Button label', `${key}_button`, c[key].button)}
          ${textarea('Title', `${key}_title`, c[key].title, { wide: true, rows: 2 })}
          ${textarea('Text', `${key}_text`, c[key].text, { wide: true, rows: 2 })}
        </div>
      </div>`;
    return `
      <form data-section-form="cta">
        ${card('business', 'For businesses')}
        ${card('recruiter', 'For recruiters')}
        <div class="panel__foot" style="margin-top:1.1rem;border:1px solid var(--line);border-radius:var(--r)"><button class="btn btn--ink" type="submit">Save calls to action</button></div>
      </form>`;
  }

  function categoriesForm() {
    const cats = state.site.categories;
    const platforms = state.site.platforms;
    return `
      <form data-section-form="categories" class="panel">
        <div class="panel__body">
          <div class="section-label"><h3>Project categories</h3><span>${cats.length} groups</span></div>
          <div class="list-editor" data-categories>
            ${cats.map((c) => categoryRow(c)).join('')}
          </div>
          <button class="btn btn--ghost btn--sm list-add" type="button" data-add-category style="margin-top:0.7rem">+ Add category</button>
          <p class="hint" style="margin-top:0.7rem">The id is used in the URL. Change it only if you are happy to update links.</p>
        </div>
        <div class="panel__foot"><button class="btn btn--ink" type="submit">Save categories</button></div>
      </form>

      <form data-section-form="platforms" class="panel">
        <div class="panel__body">
          <div class="section-label"><h3>Platforms</h3><span>Disabled platforms stay hidden</span></div>
          <div class="list-editor" data-platforms>
            ${platforms.map((p) => platformRow(p)).join('')}
          </div>
          <button class="btn btn--ghost btn--sm list-add" type="button" data-add-platform style="margin-top:0.7rem">+ Add platform</button>
          <p class="hint" style="margin-top:0.7rem">Shopify is intentionally disabled. Enable it only when you have real Shopify work to show.</p>
        </div>
        <div class="panel__foot"><button class="btn btn--ink" type="submit">Save platforms</button></div>
      </form>`;
  }

  function categoryRow(c = { id: '', name: '', blurb: '' }) {
    return `<div class="list-row" style="grid-template-columns:130px 200px minmax(0,1fr) 28px">
      <input class="inp" name="cat_id" value="${esc(c.id)}" placeholder="id" aria-label="Category id">
      <input class="inp" name="cat_name" value="${esc(c.name)}" placeholder="Name" aria-label="Category name">
      <input class="inp" name="cat_blurb" value="${esc(c.blurb)}" placeholder="Short description" aria-label="Category description">
      <button class="list-row__remove" type="button" data-remove-row aria-label="Remove category">✕</button>
    </div>`;
  }

  function platformRow(p = { id: '', name: '', enabled: true }) {
    return `<div class="list-row" style="grid-template-columns:130px minmax(0,1fr) 120px 28px">
      <input class="inp" name="platform_id" value="${esc(p.id)}" placeholder="id" aria-label="Platform id">
      <input class="inp" name="platform_name" value="${esc(p.name)}" placeholder="Name" aria-label="Platform name">
      <label class="switch"><input type="checkbox" name="platform_enabled" ${p.enabled ? 'checked' : ''}><i></i>Visible</label>
      <button class="list-row__remove" type="button" data-remove-row aria-label="Remove platform">✕</button>
    </div>`;
  }

  function contactForm() {
    const c = state.site.contact;
    return `
      <form data-section-form="contact" class="panel">
        <div class="panel__body">
          <div class="section-label"><h3>Section copy</h3><span>Homepage contact</span></div>
          <div class="grid-2">
            ${field('Headline', 'headline', c.headline, { wide: true })}
            ${textarea('Intro', 'intro', c.intro, { wide: true, rows: 3 })}
          </div>
          <div class="section-label" style="margin-top:1.6rem"><h3>Form options</h3><span>One per line</span></div>
          <div class="grid-2">
            ${textarea('Project types', 'types', (c.types || []).join('\n'), { rows: 8 })}
            ${textarea('Budget ranges', 'budgets', (c.budgets || []).join('\n'), { rows: 8 })}
          </div>
        </div>
        <div class="panel__foot"><button class="btn btn--ink" type="submit">Save contact form</button></div>
      </form>`;
  }

  function seoForm() {
    const s = state.site.seo;
    return `
      <form data-section-form="seo" class="panel">
        <div class="panel__body">
          <div class="section-label"><h3>Search &amp; sharing</h3><span>Applies site-wide</span></div>
          <div class="grid-2">
            ${field('Meta title', 'title', s.title, { wide: true, hint: '≈ 60 characters' })}
            ${textarea('Meta description', 'description', s.description, { wide: true, rows: 3, hint: '≈ 155 characters' })}
            ${field('Canonical site URL', 'site_url', s.site_url, { wide: true, type: 'url', ph: 'https://abdelrahman.dev' })}
          </div>
          <div class="section-label" style="margin-top:1.6rem"><h3>Social image</h3><span>1200 × 630 recommended</span></div>
          <div class="media-box" style="max-width:360px">
            <div class="media-box__stage"><img data-og-preview src="${esc(mediaUrl(s.og_image))}" alt=""></div>
            <div class="media-box__foot">
              <strong>${esc((s.og_image || '').split('/').pop() || 'No image')}</strong>
              <label class="icon-btn upload-btn" title="Upload social image">↑<input type="file" accept="image/*" data-upload="og" aria-label="Upload social image"></label>
            </div>
          </div>
          <input type="hidden" name="og_image" value="${esc(s.og_image)}">
          <p class="hint" style="margin-top:0.5rem">Upload, then save this section.</p>
        </div>
        <div class="panel__foot"><button class="btn btn--ink" type="submit">Save SEO</button></div>
      </form>`;
  }

  function emailForm() {
    const s = state.site.smtp;
    return `
      <form data-section-form="smtp" class="panel">
        <div class="panel__body">
          <div class="section-label"><h3>Delivery</h3><span>Contact form notifications</span></div>
          <div class="form-actions" style="margin-bottom:1rem">${switchField('Send through SMTP', 'enabled', s.enabled)}</div>
          <div class="grid-2">
            ${field('SMTP host', 'host', s.host, { ph: 'mail.yourdomain.com' })}
            ${field('Port', 'port', s.port, { type: 'number' })}
            <label class="f"><span>Encryption</span><select name="secure">
              ${[['tls', 'TLS (587)'], ['ssl', 'SSL (465)'], ['none', 'None']].map(([id, label]) => `<option value="${id}" ${s.secure === id ? 'selected' : ''}>${label}</option>`).join('')}
            </select></label>
            ${field('Username', 'username', s.username)}
            ${field('Password', 'password', '', { type: 'password', ph: 'Leave blank to keep the current password' })}
            ${field('From email', 'from_email', s.from_email, { type: 'email' })}
            ${field('From name', 'from_name', s.from_name)}
            ${field('Send notifications to', 'to_email', s.to_email, { type: 'email' })}
          </div>
          <p class="hint" style="margin-top:0.9rem">Every enquiry is stored in Messages even if SMTP fails, so nothing is lost. Use a mailbox password, not your main account password.</p>
        </div>
        <div class="panel__foot"><button class="btn btn--ink" type="submit">Save email settings</button></div>
      </form>`;
  }

  function settingsForm() {
    const s = state.site.settings;
    return `
      <form data-section-form="settings" class="panel">
        <div class="panel__body">
          <div class="section-label"><h3>Homepage</h3><span>Display options</span></div>
          <div class="grid-2">
            ${field('Projects per category on the homepage', 'per_category_home', s.per_category_home, { type: 'number', hint: '1–6' })}
            ${field('Google Analytics measurement ID', 'analytics_id', s.analytics_id, { ph: 'G-XXXXXXX' })}
          </div>
          <div class="form-actions" style="margin-top:1rem;flex-wrap:wrap;gap:1.4rem">
            ${switchField('Show before / after when real pairs exist', 'before_after_enabled', s.before_after_enabled)}
            ${switchField('Show the inbox email on the contact section', 'show_inbox_email', s.show_inbox_email)}
          </div>
        </div>
        <div class="panel__foot"><button class="btn btn--ink" type="submit">Save settings</button></div>
      </form>`;
  }

  /* ---------- Content wiring ---------- */

  function wireContent(section) {
    const bindList = (selector, addSelector, template) => {
      const add = $(addSelector);
      if (!add) return;
      add.addEventListener('click', () => {
        const holder = $(selector);
        holder.insertAdjacentHTML('beforeend', template());
      });
    };

    const view = $('[data-view]');
    view.addEventListener('click', (event) => {
      const removeGroup = event.target.closest('[data-remove-group]');
      if (removeGroup) {
        removeGroup.closest('[data-group]')?.remove();
        return;
      }
      const addItem = event.target.closest('[data-add-item]');
      if (addItem) {
        addItem.closest('[data-group]')?.querySelector('[data-items]')?.insertAdjacentHTML('beforeend', skillItem());
        return;
      }
      const removeRow = event.target.closest('[data-remove-row]');
      if (removeRow) {
        const row = removeRow.closest('.skill-editor__row') || removeRow.closest('.list-row');
        row?.remove();
      }
    });

    if (section === 'profile') {
      bindList('[data-socials]', '[data-add-social]', () => socialRow());
    }

    if (section === 'hero') {
      bindList('[data-meta]', '[data-add-meta]', () => metaRow());
    }

    if (section === 'about') {
      bindList('[data-facts]', '[data-add-fact]', () => factRow());
      bindList('[data-highlights]', '[data-add-highlight]', () => highlightRow());
    }

    if (section === 'services') {
      bindList('[data-services]', '[data-add-service]', () => serviceRow());
    }

    if (section === 'workflow') {
      bindList('[data-workflow]', '[data-add-step]', () => workflowRow());
    }

    if (section === 'categories') {
      bindList('[data-categories]', '[data-add-category]', () => categoryRow());
      bindList('[data-platforms]', '[data-add-platform]', () => platformRow());
    }

    if (section === 'expertise') {
      $('[data-add-group]')?.addEventListener('click', () => {
        $('[data-groups]').insertAdjacentHTML('beforeend', skillGroup());
      });
    }

    const sectionForm = $(`[data-section-form="${section}"]`);
    if (!sectionForm) return;
    sectionForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = $('button[type="submit"]', sectionForm);
      busy(button, true, 'Saving');
      try {
        const payload = collectSection(section, sectionForm);
        const res = await api('admin/save', { section, value: payload });
        state.site = { ...state.site, ...res.site };
        toast('Saved.');
        if (section === 'categories' || section === 'platforms') renderContent(section);
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        busy(button, false);
      }
    });
  }

  function collectSection(section, form) {
    const fd = new FormData(form);
    const get = (key) => String(fd.get(key) || '').trim();
    const all = (key) => fd.getAll(key).map((v) => String(v || '').trim());

    switch (section) {
      case 'profile': {
        const labels = all('social_label');
        const urls = all('social_url');
        return {
          name: get('name'), short_name: get('short_name'), role: get('role'), tagline: get('tagline'),
          intro: get('intro'), about_headline: get('about_headline'), about_body: get('about_body'),
          experience_years: Number(get('experience_years')) || 0, location: get('location'),
          email: get('email'), whatsapp: get('whatsapp'), whatsapp_url: get('whatsapp_url'),
          availability_text: get('availability_text'), available: fd.get('available') === 'on',
          portrait: get('portrait'), cv: get('cv'),
          socials: labels.map((label, i) => ({ label, url: urls[i] || '' })).filter((s) => s.label && s.url),
        };
      }
      case 'hero': {
        const labels = all('meta_label');
        const subs = all('meta_sub');
        return {
          eyebrow: get('eyebrow'), headline: get('headline'),
          meta: labels.map((label, i) => ({ label, sub: subs[i] || '' })).filter((m) => m.label || m.sub),
        };
      }
      case 'about': {
        const fl = all('fact_label');
        const fdet = all('fact_detail');
        const hv = all('highlight_value');
        const hl = all('highlight_label');
        return {
          quote: get('quote'),
          facts: fl.map((label, i) => ({ label, detail: fdet[i] || '' })).filter((f) => f.label || f.detail),
          highlights: hv.map((value, i) => ({ value, label: hl[i] || '' })).filter((h) => h.value || h.label),
        };
      }
      case 'services': {
        const titles = all('service_title');
        const texts = all('service_text');
        return titles.map((title, i) => ({ title, text: texts[i] || '' })).filter((s) => s.title);
      }
      case 'workflow': {
        const nos = all('step_no');
        const titles = all('step_title');
        const texts = all('step_text');
        return nos.map((no, i) => ({ no, title: titles[i] || '', text: texts[i] || '' })).filter((w) => w.title || w.text);
      }
      case 'expertise': {
        return $$('[data-group]').map((group) => {
          const title = group.querySelector('[name="group_title"]').value.trim();
          const note = group.querySelector('[name="group_note"]').value.trim();
          const items = $$('.skill-editor__row', group).map((row) => ({
            name: row.querySelector('[name="item_name"]').value.trim(),
            level: row.querySelector('[name="item_level"]').value,
          })).filter((i) => i.name);
          return { title, note, items };
        }).filter((g) => g.title);
      }
      case 'cta': {
        return {
          business: { eyebrow: get('business_eyebrow'), title: get('business_title'), text: get('business_text'), button: get('business_button') },
          recruiter: { eyebrow: get('recruiter_eyebrow'), title: get('recruiter_title'), text: get('recruiter_text'), button: get('recruiter_button') },
        };
      }
      case 'categories': {
        const ids = all('cat_id');
        const names = all('cat_name');
        const blurbs = all('cat_blurb');
        return names.map((name, i) => ({ id: ids[i] || name, name, blurb: blurbs[i] || '' })).filter((c) => c.name);
      }
      case 'platforms': {
        const ids = all('platform_id');
        const names = all('platform_name');
        const enabled = $$('[data-platforms] [name="platform_enabled"]').map((input) => input.checked);
        return names.map((name, i) => ({ id: ids[i] || name, name, enabled: Boolean(enabled[i]) })).filter((p) => p.name);
      }
      case 'contact': {
        return {
          headline: get('headline'), intro: get('intro'),
          types: lines(get('types')), budgets: lines(get('budgets')),
        };
      }
      case 'seo': {
        return { title: get('title'), description: get('description'), site_url: get('site_url'), og_image: get('og_image') };
      }
      case 'smtp': {
        return {
          enabled: fd.get('enabled') === 'on', host: get('host'), port: Number(get('port')) || 587,
          secure: get('secure'), username: get('username'), password: String(fd.get('password') || ''),
          from_email: get('from_email'), from_name: get('from_name'), to_email: get('to_email'),
        };
      }
      case 'settings': {
        return {
          per_category_home: Number(get('per_category_home')) || 3,
          before_after_enabled: fd.get('before_after_enabled') === 'on',
          show_inbox_email: fd.get('show_inbox_email') === 'on',
          analytics_id: get('analytics_id'),
        };
      }
      default:
        return {};
    }
  }

  /* ---------- Account ---------- */

  function renderAccount() {
    const admin = state.site.admin || {};
    const i = state.integrations || {};
    setTop('Account', 'Account & security', '');
    $('[data-view]').innerHTML = `
      <div class="view-head">
        <div>
          <h2>${esc(admin.username || 'admin')}</h2>
          <p>Last sign-in: ${esc(fmtDateTime(admin.last_login))}. Sessions expire after 12 hours.</p>
        </div>
        <a class="btn btn--ghost btn--sm" href="${esc(apiUrl('admin/export'))}">Download backup</a>
      </div>

      <form data-password-form class="panel">
        <div class="panel__body">
          <div class="section-label"><h3>Change password</h3><span>You will be signed out</span></div>
          <div class="grid-3">
            ${field('Current password', 'current', '', { type: 'password' })}
            ${field('New password', 'password', '', { type: 'password', hint: '10+ characters' })}
            ${field('Confirm new password', 'confirm', '', { type: 'password' })}
          </div>
        </div>
        <div class="panel__foot"><button class="btn btn--ink" type="submit">Update password</button></div>
      </form>

      <div class="panel">
        <div class="panel__head"><h3>Server capabilities</h3><span class="hint">Used by uploads, analysis and screenshots</span></div>
        <div class="panel__body readiness">
          ${[
            ['GD image library', i.gd],
            ['WebP support', i.webp],
            ['cURL (analysis &amp; capture)', i.curl],
            ['Data folder writable', state.checks.data_writable],
            ['Uploads folder writable', state.checks.uploads_writable],
          ].map(([label, ok]) => `<div class="check ${ok ? 'is-ok' : 'is-warn'}"><span class="check__dot">${ok ? '✓' : '!'}</span><span>${label}</span><em>${ok ? 'Ready' : 'Unavailable'}</em></div>`).join('')}
        </div>
        <div class="panel__body" style="border-top:1px solid var(--line)">
          <p class="hint">Maximum upload size set by the host: <strong>${esc(state.maxUpload || '—')}</strong>. If screenshots fail, check that the server can make outbound requests.</p>
        </div>
      </div>
    `;

    $('[data-password-form]').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const data = Object.fromEntries(new FormData(form).entries());
      if (data.password !== data.confirm) {
        toast('The new passwords do not match.', 'error');
        return;
      }
      const button = $('button[type="submit"]', form);
      busy(button, true, 'Updating');
      try {
        await api('admin/password', data);
        toast('Password updated. Signing out…');
        setTimeout(() => { location.href = `${base}/admin.php`; }, 900);
      } catch (err) {
        toast(err.message, 'error');
        busy(button, false);
      }
    });
  }

  boot();
})();
