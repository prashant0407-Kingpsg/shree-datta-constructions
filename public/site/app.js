/* Shree Datta Constructions — Connected Frontend Controller
 * Connects the preserved UI to Express + Supabase PostgreSQL + Groq APIs.
 * No hardcoded passwords, no localStorage business data, safe text escaping.
 */
(function () {
  'use strict';

  const API_BASE = '/api';

  function esc(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeHref(url) {
    if (!url) return '#';
    try {
      const parsed = new URL(url, window.location.origin);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'tel:') {
        return parsed.href;
      }
    } catch {
      return '#';
    }
    return '#';
  }

  function showToast(msg, isError) {
    const el = document.getElementById('portalToast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'portal-toast show' + (isError ? ' error' : '');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      el.className = 'portal-toast';
    }, 3200);
  }

  async function apiFetch(path, options) {
    const opts = Object.assign({ credentials: 'include' }, options || {});
    const method = (opts.method || 'GET').toUpperCase();
    const headers = Object.assign({}, opts.headers || {});
    if (opts.body !== undefined && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (method !== 'GET' && method !== 'HEAD') {
      headers['X-Requested-With'] = 'fetch';
    }
    opts.headers = headers;
    if (opts.body !== undefined && typeof opts.body !== 'string') {
      opts.body = JSON.stringify(opts.body);
    }

    const res = await fetch(API_BASE + path, opts);
    const text = await res.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text || 'Unexpected server response.' };
    }
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.details = data.details;
      throw err;
    }
    return data;
  }

  /* ===== MAIN SITE CONTENT (PRESERVED EXACTLY) ===== */
  const services = [
    { icon: 'fa-pen-ruler', title: 'AutoCAD Planning', desc: 'Precise, standards-compliant CAD drafting for accurate, buildable plans.' },
    { icon: 'fa-ruler-combined', title: '2D Planning', desc: 'Functional floor layouts optimised for space, flow and daylight.' },
    { icon: 'fa-couch', title: '3D Interior Design', desc: 'Photoreal interior visualisation that brings every room to life.' },
    { icon: 'fa-building', title: '3D Elevation / Exterior Design', desc: 'Striking façade and elevation renders for a confident first look.' },
    { icon: 'fa-chair', title: 'Furniture Layout & Detailing', desc: 'Considered furniture placement with clear working detail sheets.' },
    { icon: 'fa-bolt', title: 'Electrical Layout', desc: 'Safe, code-aligned electrical planning down to every point.' },
    { icon: 'fa-faucet-drip', title: 'Plumbing Layout', desc: 'Efficient water supply and drainage routing without guesswork.' },
    { icon: 'fa-drafting-compass', title: 'Working Drawings', desc: 'Detailed construction drawings your contractor can build from.' },
  ];
  document.getElementById('servicesGrid').innerHTML = services
    .map(
      (s) => `
      <div class="service-card">
        <div class="service-icon"><i class="fa-solid ${esc(s.icon)}"></i></div>
        <h3>${esc(s.title)}</h3>
        <p>${esc(s.desc)}</p>
        <a href="#contact" class="service-link">Enquire Now <i class="fa-solid fa-arrow-right"></i></a>
      </div>`
    )
    .join('');

  const defaultProjects = [
    { cat: 'Residential', title: 'Contemporary Family Home', img: '/assets/aistudio/residential-family-home_f1d9f9bd.jpg', alt: 'Contemporary white residential family home with corner glazing designed by Shree Datta Constructions', desc: 'A clean-lined family residence where the massing, glazing and material palette are worked out at the planning stage.' },
    { cat: 'Interior', title: 'Warm Minimal Living Room', img: '/assets/aistudio/interior-living-room_55a93aa5.jpg', alt: 'Warm minimal living room interior design with cove ceiling lighting and modern sofa', desc: 'A living space layout balancing warm materials with a restrained furniture plan.' },
    { cat: 'Exterior', title: 'Modern Villa Elevation', img: '/assets/aistudio/exterior-villa-elevation_add176fc.jpg', alt: 'Modern stone and glass villa 3D exterior elevation with landscaped lawn and pool', desc: 'Façade and elevation study exploring proportion, shadow lines and material transitions.' },
    { cat: '2D Planning', title: 'Detailed Floor Plan', img: '/assets/aistudio/floor-plan-drafting_0e1f238b.jpg', alt: 'Detailed architectural 2D floor plan drafting sheet with scale ruler and pencil', desc: 'A functional floor plan resolving room adjacencies, circulation and daylight.' },
    { cat: 'Interior', title: 'Statement Lounge Design', img: '/assets/aistudio/interior-lounge-design_5cc723a3.jpg', alt: 'Statement lounge interior featuring panelled accent wall and ring chandelier lighting', desc: 'A lounge design built around one statement lighting moment.' },
    { cat: 'Working Drawings', title: 'Structural Working Set', img: '/assets/aistudio/working-drawing-blueprint_b5b360da.jpg', alt: 'Detailed structural working drawing blueprint sheet prepared for site execution', desc: 'A complete working drawing set prepared for direct handover to the contractor.' },
  ];
  let portfolioProjects = defaultProjects.slice();
  const pGrid = document.getElementById('portfolioGrid');
  let currentList = portfolioProjects.slice();

  function renderProjects(filter) {
    currentList = portfolioProjects.filter((p) => filter === 'All' || p.cat === filter);
    pGrid.innerHTML = currentList
      .map(
        (p, i) => `
        <div class="p-card" data-cat="${esc(p.cat)}" data-index="${i}" tabindex="0" role="button" aria-label="View ${esc(p.title)}">
          <img src="${esc(p.img)}" alt="${esc(p.alt || p.title + ' - ' + p.cat)}" loading="lazy" decoding="async">
          <span class="view"><i class="fa-solid fa-magnifying-glass-plus"></i></span>
          <div class="p-content">
            <span class="p-cat">${esc(p.cat)}</span>
            <h3>${esc(p.title)}</h3>
          </div>
        </div>`
      )
      .join('');
    pGrid.querySelectorAll('.p-card').forEach((card) => {
      card.addEventListener('click', () => openLightbox(parseInt(card.dataset.index, 10)));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openLightbox(parseInt(card.dataset.index, 10));
        }
      });
    });
  }
  renderProjects('All');

  // Opportunistically hydrate published portfolio projects from API when DB is connected.
  apiFetch('/projects/public')
    .then((res) => {
      if (Array.isArray(res.data) && res.data.length > 0) {
        portfolioProjects = res.data.map((p) => ({
          cat: p.category,
          title: p.title,
          img: p.image_url || '/assets/aistudio/residential-family-home_f1d9f9bd.jpg',
          alt: `${p.title} - ${p.category}`,
          desc: p.description || `${p.scope || 'Planning & Design'} in ${p.location || 'Kolhapur'}.`,
        }));
        const activeFilter = document.querySelector('.filter-pill.active');
        renderProjects(activeFilter ? activeFilter.dataset.filter : 'All');
      }
    })
    .catch(() => {});

  document.querySelectorAll('.filter-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-pill').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderProjects(btn.dataset.filter);
    });
  });

  // LIGHTBOX
  const lbOverlay = document.getElementById('lightboxOverlay');
  let lbIndex = 0;
  function openLightbox(i) {
    lbIndex = i;
    updateLightbox();
    lbOverlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
  function updateLightbox() {
    const p = currentList[lbIndex];
    if (!p) return;
    document.getElementById('lbImg').src = p.img;
    document.getElementById('lbImg').alt = p.alt || p.title + ' - ' + p.cat;
    document.getElementById('lbCat').textContent = p.cat.toUpperCase();
    document.getElementById('lbTitle').textContent = p.title;
    document.getElementById('lbDesc').textContent = p.desc;
    document.getElementById('lbMetaCat').textContent = p.cat;
    document.getElementById('lbCounter').textContent = lbIndex + 1 + ' / ' + currentList.length;
  }
  function closeLightbox() {
    lbOverlay.classList.remove('open');
    document.body.style.overflow = '';
  }
  document.getElementById('lbClose').addEventListener('click', closeLightbox);
  lbOverlay.addEventListener('click', (e) => {
    if (e.target === lbOverlay) closeLightbox();
  });
  document.getElementById('lbPrev').addEventListener('click', () => {
    lbIndex = (lbIndex - 1 + currentList.length) % currentList.length;
    updateLightbox();
  });
  document.getElementById('lbNext').addEventListener('click', () => {
    lbIndex = (lbIndex + 1) % currentList.length;
    updateLightbox();
  });
  document.addEventListener('keydown', (e) => {
    if (!lbOverlay.classList.contains('open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') document.getElementById('lbPrev').click();
    if (e.key === 'ArrowRight') document.getElementById('lbNext').click();
  });

  // PROCESS TIMELINE
  const steps = [
    { n: '01', title: 'Consultation', desc: 'We listen to your idea, budget and goals for the space.' },
    { n: '02', title: 'Site & Requirement Discussion', desc: 'Understanding the site, constraints and exact requirements.' },
    { n: '03', title: 'Planning & Design', desc: 'Layouts, elevations and 3D visualisation take shape.' },
    { n: '04', title: 'Working Drawings', desc: 'Detailed, buildable drawings prepared for execution.' },
    { n: '05', title: 'Project Support', desc: 'Guidance and clarity through the build for a stronger result.' },
  ];
  document.getElementById('timeline').innerHTML = steps
    .map(
      (s) => `
      <div class="t-step active">
        <div class="t-num">${esc(s.n)}</div>
        <div class="t-content"><h3>${esc(s.title)}</h3><p>${esc(s.desc)}</p></div>
      </div>`
    )
    .join('');

  // SCROLL REVEAL
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      });
    },
    { threshold: 0.15 }
  );
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

  /* ===== PUBLIC ENQUIRY FORM (CONNECTED TO POST /api/enquiries) ===== */
  const enquiryForm = document.getElementById('enquiryForm');
  const formSuccess = document.getElementById('formSuccess');
  const submitBtn = document.getElementById('submitBtn');
  const errorBanner = document.getElementById('formErrorBanner');
  const errorText = document.getElementById('formErrorText');

  function setInvalid(id, invalid) {
    document.getElementById(id).classList.toggle('invalid', invalid);
  }

  enquiryForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBanner.classList.remove('show');

    let valid = true;
    const name = document.getElementById('name').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const email = document.getElementById('email').value.trim();
    const ptype = document.getElementById('ptype').value;
    const message = document.getElementById('message').value.trim();

    setInvalid('f-name', name.length < 2);
    if (name.length < 2) valid = false;
    const phoneOk = /^[0-9+\-\s()]{7,18}$/.test(phone);
    setInvalid('f-phone', !phoneOk);
    if (!phoneOk) valid = false;

    if (email.length) {
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      document.getElementById('email').closest('.field').classList.toggle('invalid', !emailOk);
      if (!emailOk) valid = false;
    } else {
      document.getElementById('email').closest('.field').classList.remove('invalid');
    }

    setInvalid('f-type', !ptype);
    if (!ptype) valid = false;
    setInvalid('f-message', message.length < 5);
    if (message.length < 5) valid = false;

    if (!valid) return;

    submitBtn.disabled = true;
    submitBtn.classList.add('loading');

    try {
      const res = await apiFetch('/enquiries', {
        method: 'POST',
        body: { name, phone, email, projectType: ptype, message, source: 'website' },
      });

      const waMsg = res.whatsapp?.message || '';
      const waShareUrl = res.whatsapp?.shareUrl || 'https://chat.whatsapp.com/HD0N2RuMj0r7p0JnvGpy09?mode=gi_t';

      if (waMsg && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(waMsg).catch(() => {});
      }

      const waLinkEl = document.getElementById('waFallbackLink');
      if (waLinkEl) waLinkEl.href = safeHref(waShareUrl);

      enquiryForm.style.display = 'none';
      formSuccess.classList.add('show');
    } catch (err) {
      errorText.textContent = err.message || 'Could not submit enquiry. Please call 9851505007.';
      errorBanner.classList.add('show');
    } finally {
      submitBtn.disabled = false;
      submitBtn.classList.remove('loading');
    }
  });

  /* ===== RUTUILOVEX AI ASSISTANT (GROQ + AUTO LEAD CAPTURE) ===== */
  const aiLauncher = document.getElementById('aiLauncher');
  const aiDrawer = document.getElementById('aiDrawer');
  const aiCloseBtn = document.getElementById('aiCloseBtn');
  const aiClearBtn = document.getElementById('aiClearBtn');
  const aiMessagesEl = document.getElementById('aiMessages');
  const aiForm = document.getElementById('aiForm');
  const aiInput = document.getElementById('aiInput');
  const aiSendBtn = document.getElementById('aiSendBtn');
  const aiLeadToggle = document.getElementById('aiLeadToggle');
  const aiLeadForm = document.getElementById('aiLeadForm');

  let aiLanguage = 'auto';
  let aiSessionToken = null;
  let aiHistory = [];

  function appendAiBubble(role, text, extraLinkUrl, extraLinkLabel) {
    const div = document.createElement('div');
    div.className = 'ai-msg ' + role;
    div.textContent = text;
    if (extraLinkUrl && extraLinkLabel) {
      const br = document.createElement('br');
      const a = document.createElement('a');
      a.href = safeHref(extraLinkUrl);
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = extraLinkLabel;
      a.style.display = 'inline-block';
      a.style.marginTop = '6px';
      a.style.fontWeight = '600';
      a.style.textDecoration = 'underline';
      div.appendChild(br);
      div.appendChild(a);
    }
    aiMessagesEl.appendChild(div);
    aiMessagesEl.scrollTop = aiMessagesEl.scrollHeight;
  }

  function resetAiWelcome() {
    aiMessagesEl.innerHTML = '';
    appendAiBubble(
      'assistant',
      'Namaskar! I am RUTUILOVEX, the AI Assistant for Shree Datta Constructions. Ask me in English, हिंदी, or मराठी about 2D planning, 3D interior/exterior design, working drawings, or share your name and phone number to save an enquiry automatically.'
    );
  }
  resetAiWelcome();

  aiLauncher.addEventListener('click', () => {
    aiDrawer.classList.toggle('open');
    if (aiDrawer.classList.contains('open')) aiInput.focus();
  });
  aiCloseBtn.addEventListener('click', () => aiDrawer.classList.remove('open'));
  aiLeadToggle.addEventListener('click', () => aiLeadForm.classList.toggle('open'));

  document.querySelectorAll('.ai-lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.ai-lang-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      aiLanguage = btn.dataset.lang;
    });
  });

  aiClearBtn.addEventListener('click', async () => {
    const oldToken = aiSessionToken;
    aiSessionToken = null;
    aiHistory = [];
    resetAiWelcome();
    if (oldToken) {
      try {
        await apiFetch('/ai/conversations/' + encodeURIComponent(oldToken), { method: 'DELETE' });
      } catch {
        // Ignore if not persisted yet
      }
    }
  });

  aiForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const message = aiInput.value.trim();
    if (!message) return;

    aiInput.value = '';
    aiSendBtn.disabled = true;
    appendAiBubble('user', message);

    const typingDiv = document.createElement('div');
    typingDiv.className = 'ai-msg assistant';
    typingDiv.textContent = '...';
    aiMessagesEl.appendChild(typingDiv);
    aiMessagesEl.scrollTop = aiMessagesEl.scrollHeight;

    try {
      const payload = {
        message,
        language: aiLanguage,
        history: aiHistory.slice(-10),
      };
      if (aiSessionToken) payload.sessionToken = aiSessionToken;

      const res = await apiFetch('/ai/chat', {
        method: 'POST',
        body: payload,
      });

      typingDiv.remove();
      aiSessionToken = res.sessionToken || aiSessionToken;
      appendAiBubble('assistant', res.reply || 'Thank you for your message.');
      aiHistory.push({ role: 'user', content: message });
      aiHistory.push({ role: 'assistant', content: res.reply || '' });

      if (res.capturedEnquiry) {
        const waUrl = res.capturedEnquiry.whatsapp?.shareUrl || '';
        appendAiBubble(
          'system-note',
          `Enquiry automatically saved for ${res.capturedEnquiry.name} (${res.capturedEnquiry.projectType}). Our team will contact you shortly.`,
          waUrl,
          waUrl ? 'Share on WhatsApp →' : ''
        );
      }
    } catch (err) {
      typingDiv.remove();
      appendAiBubble(
        'error-note',
        err.message || 'RUTUILOVEX is temporarily unavailable. Please call 9851505007.'
      );
    } finally {
      aiSendBtn.disabled = false;
      aiInput.focus();
    }
  });

  aiLeadForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('aiLeadName').value.trim();
    const phone = document.getElementById('aiLeadPhone').value.trim();
    const projectType = document.getElementById('aiLeadType').value;
    const message = document.getElementById('aiLeadMessage').value.trim();
    try {
      const res = await apiFetch('/ai/capture-lead', {
        method: 'POST',
        body: { name, phone, projectType, message, sessionToken: aiSessionToken || undefined },
      });
      aiLeadForm.reset();
      aiLeadForm.classList.remove('open');
      appendAiBubble(
        'system-note',
        `Enquiry saved for ${name} (${projectType}).`,
        res.whatsapp?.shareUrl || '',
        res.whatsapp?.shareUrl ? 'Share on WhatsApp →' : ''
      );
    } catch (err) {
      appendAiBubble('error-note', err.message || 'Could not save enquiry.');
    }
  });

  /* ===== STAFF & ADMIN PORTAL (REAL COOKIE AUTH + DB APIS) ===== */
  const portal = document.getElementById('staffPortal');
  const loginScreen = document.getElementById('loginScreen');
  const dashboardScreen = document.getElementById('dashboardScreen');
  const loginForm = document.getElementById('loginForm');
  const bootstrapForm = document.getElementById('bootstrapForm');
  const bootstrapNotice = document.getElementById('bootstrapNotice');
  const loginError = document.getElementById('loginError');
  const loginErrorMessage = document.getElementById('loginErrorMessage');
  const loginBtn = document.getElementById('loginBtn');
  const staffNameEl = document.getElementById('staffName');
  const staffRoleEl = document.getElementById('staffRole');
  const greetingNameEl = document.getElementById('greetingName');
  const adminNavBtn = document.getElementById('adminNavBtn');

  let currentUser = null;
  let staffOptions = [];
  let enquiriesCache = [];
  let customersCache = [];
  let projectsCache = [];
  let currentEnquiryId = null;

  function getTodayIso() {
    return new Date().toISOString().slice(0, 10);
  }

  function renderFollowUpBadge(dateStr, status) {
    if (!dateStr) return '<span class="followup-badge none">—</span>';
    const today = getTodayIso();
    if (status === 'Completed') {
      return `<span class="followup-badge none">${esc(dateStr)}</span>`;
    }
    if (dateStr < today) {
      return `<span class="followup-badge overdue"><i class="fas fa-clock"></i> ${esc(dateStr)}</span>`;
    }
    if (dateStr === today) {
      return `<span class="followup-badge today"><i class="fas fa-calendar-day"></i> Today</span>`;
    }
    return `<span class="followup-badge upcoming">${esc(dateStr)}</span>`;
  }

  function renderWaBadge(status) {
    if (status === 'sent') {
      return '<span class="wa-notification-sent"><i class="fas fa-check-circle"></i> WA Sent</span>';
    }
    if (status === 'failed') {
      return '<span class="wa-notification-failed"><i class="fas fa-times-circle"></i> WA Failed</span>';
    }
    return '<span class="wa-notification-pending"><i class="fas fa-clock"></i> Pending</span>';
  }

  function setPortalUser(user) {
    currentUser = user;
    staffNameEl.textContent = user.full_name;
    staffRoleEl.textContent = user.role === 'admin' ? 'Administrator' : 'Staff';
    greetingNameEl.textContent = user.full_name;
    if (adminNavBtn) {
      adminNavBtn.style.display = user.role === 'admin' ? 'flex' : 'none';
    }
    const delBtn = document.getElementById('eDelete');
    if (delBtn) delBtn.style.display = user.role === 'admin' ? 'inline-flex' : 'none';
    loginScreen.style.display = 'none';
    dashboardScreen.style.display = 'flex';
  }

  async function checkSessionAndSetup() {
    loginError.style.display = 'none';
    bootstrapForm.style.display = 'none';
    bootstrapNotice.style.display = 'none';
    loginForm.style.display = 'block';

    try {
      const me = await apiFetch('/auth/me');
      if (me.user) {
        setPortalUser(me.user);
        await loadAllPortalData();
        return;
      }
    } catch {
      // Not signed in — inspect setup status
    }

    try {
      const status = await apiFetch('/auth/setup-status');
      if (!status.databaseConfigured) {
        loginError.style.display = 'flex';
        loginErrorMessage.textContent =
          'Database is not configured yet. Set DATABASE_URL in server environment variables.';
      } else if (status.needsAdminBootstrap) {
        bootstrapNotice.style.display = 'block';
        bootstrapForm.style.display = 'block';
        loginForm.style.display = 'none';
      }
    } catch {
      // Show regular login form
    }
  }

  async function openPortal() {
    document.body.classList.add('portal-active');
    portal.style.display = 'block';
    loginScreen.style.display = 'flex';
    dashboardScreen.style.display = 'none';
    loginForm.reset();
    bootstrapForm.reset();
    await checkSessionAndSetup();
  }

  function closePortal() {
    document.body.classList.remove('portal-active');
    portal.style.display = 'none';
  }

  document.getElementById('openPortalBtn').addEventListener('click', (e) => {
    e.preventDefault();
    openPortal();
  });
  document.getElementById('closePortalBtn').addEventListener('click', closePortal);
  document.getElementById('closePortalBtnDash').addEventListener('click', closePortal);

  document.getElementById('togglePassword').addEventListener('click', function () {
    const input = document.getElementById('loginPassword');
    input.type = input.type === 'password' ? 'text' : 'password';
    this.querySelector('i').classList.toggle('fa-eye');
    this.querySelector('i').classList.toggle('fa-eye-slash');
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.style.display = 'none';
    const fullName = document.getElementById('loginFullName').value.trim();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    loginBtn.disabled = true;
    loginBtn.classList.add('loading');

    try {
      const res = await apiFetch('/auth/login', {
        method: 'POST',
        body: { fullName, email, password },
      });
      setPortalUser(res.user);
      await loadAllPortalData();
      showToast('Signed in successfully.');
    } catch (err) {
      loginError.style.display = 'flex';
      loginErrorMessage.textContent = err.message || 'Invalid email or password.';
    } finally {
      loginBtn.disabled = false;
      loginBtn.classList.remove('loading');
    }
  });

  bootstrapForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.style.display = 'none';
    const fullName = document.getElementById('bootName').value.trim();
    const email = document.getElementById('bootEmail').value.trim();
    const password = document.getElementById('bootPassword').value;

    try {
      const res = await apiFetch('/auth/bootstrap-admin', {
        method: 'POST',
        body: { fullName, email, password },
      });
      setPortalUser(res.user);
      await loadAllPortalData();
      showToast('Primary admin account created.');
    } catch (err) {
      loginError.style.display = 'flex';
      loginErrorMessage.textContent = err.message || 'Could not create admin account.';
    }
  });

  document.getElementById('logoutBtn').addEventListener('click', async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // Clear UI state regardless
    }
    currentUser = null;
    dashboardScreen.style.display = 'none';
    loginScreen.style.display = 'flex';
    loginForm.reset();
    loginError.style.display = 'none';
  });

  document.getElementById('sidebarToggle').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });

  function switchTab(tabName) {
    document.querySelectorAll('.nav-item').forEach((i) => {
      i.classList.toggle('active', i.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-content').forEach((t) => t.classList.remove('active'));
    const target = document.getElementById('tab' + tabName.charAt(0).toUpperCase() + tabName.slice(1));
    if (target) target.classList.add('active');
    document.getElementById('sidebar').classList.remove('open');

    if (tabName === 'admin' && currentUser?.role === 'admin') {
      loadAdminPanel();
    }
  }

  document.querySelectorAll('.nav-item').forEach((item) => {
    item.addEventListener('click', () => switchTab(item.dataset.tab));
  });
  document.querySelectorAll('[data-goto-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.gotoTab));
  });

  function populateAssigneeSelects() {
    const filterSel = document.getElementById('enquiryAssigneeFilter');
    const modalSel = document.getElementById('eAssignedTo');
    const projSel = document.getElementById('projEngineer');

    const prevFilter = filterSel.value;
    filterSel.innerHTML =
      '<option value="">All Assignees</option><option value="unassigned">Unassigned</option>' +
      staffOptions.map((u) => `<option value="${esc(u.id)}">${esc(u.full_name)}</option>`).join('');
    filterSel.value = prevFilter;

    modalSel.innerHTML =
      '<option value="">Unassigned</option>' +
      staffOptions.map((u) => `<option value="${esc(u.id)}">${esc(u.full_name)} (${esc(u.role)})</option>`).join('');

    if (projSel) {
      projSel.innerHTML =
        '<option value="">Unassigned</option>' +
        staffOptions.map((u) => `<option value="${esc(u.id)}">${esc(u.full_name)}</option>`).join('');
    }
  }

  function getEnquiryFilterParams() {
    const params = new URLSearchParams();
    const search = document.getElementById('enquirySearch').value.trim();
    const status = document.getElementById('enquiryStatusFilter').value;
    const followUp = document.getElementById('enquiryFollowUpFilter').value;
    const assignedTo = document.getElementById('enquiryAssigneeFilter').value;
    if (search) params.set('search', search);
    if (status) params.set('status', status);
    if (followUp && followUp !== 'all') params.set('followUpFilter', followUp);
    if (assignedTo) params.set('assignedTo', assignedTo);
    return params;
  }

  async function loadSummaryStats() {
    const stats = await apiFetch('/enquiries/summary');
    document.getElementById('statEnquiries').textContent = String(stats.total);
    document.getElementById('statNewEnquiries').textContent = String(stats.newEnquiries);
    document.getElementById('statDueToday').textContent = String(stats.followUpsDueToday);
    document.getElementById('statOverdue').textContent = String(stats.overdueFollowUps);
  }

  async function loadStaffOptions() {
    const res = await apiFetch('/enquiries/staff-options');
    staffOptions = res.data || [];
    populateAssigneeSelects();
  }

  async function loadEnquiries() {
    const qs = getEnquiryFilterParams().toString();
    const res = await apiFetch('/enquiries' + (qs ? '?' + qs : ''));
    enquiriesCache = res.data || [];
    renderEnquiryTables();
  }

  function renderEnquiryTables() {
    const recentBody = document.getElementById('recentEnquiriesBody');
    const allBody = document.getElementById('enquiriesBody');

    const recent = enquiriesCache.slice(0, 5);
    if (recent.length === 0) {
      recentBody.innerHTML = '<tr><td colspan="7" class="empty-state">No enquiries found.</td></tr>';
    } else {
      recentBody.innerHTML = recent
        .map(
          (e) => `
          <tr>
            <td><strong>${esc(e.name)}</strong><br><span class="source-badge ${esc(e.source)}">${esc(e.source === 'ai_assistant' ? 'RUTUILOVEX AI' : e.source)}</span></td>
            <td>${esc(e.phone)}</td>
            <td>${esc(e.project_type)}</td>
            <td>${esc(e.assigned_to_name || 'Unassigned')}</td>
            <td>${renderFollowUpBadge(e.follow_up_date, e.status)}</td>
            <td><span class="status-badge ${esc(e.status.toLowerCase().replace(/\s+/g, ''))}">${esc(e.status)}</span></td>
            <td><button class="btn-secondary btn-sm" data-view-enquiry="${esc(e.id)}"><i class="fas fa-eye"></i> View</button></td>
          </tr>`
        )
        .join('');
    }

    if (enquiriesCache.length === 0) {
      allBody.innerHTML = '<tr><td colspan="8" class="empty-state">No enquiries match your current filters.</td></tr>';
    } else {
      allBody.innerHTML = enquiriesCache
        .map(
          (e) => `
          <tr>
            <td><strong>${esc(e.name)}</strong><br><small style="color:var(--slate-light);">${esc(e.email || 'No email')}</small></td>
            <td>${esc(e.phone)}</td>
            <td>${esc(e.project_type)}</td>
            <td>${esc(e.assigned_to_name || 'Unassigned')}</td>
            <td>${renderFollowUpBadge(e.follow_up_date, e.status)}</td>
            <td>${esc(String(e.created_at || '').slice(0, 10))}</td>
            <td><span class="status-badge ${esc(e.status.toLowerCase().replace(/\s+/g, ''))}">${esc(e.status)}</span></td>
            <td class="enquiry-actions-cell">
              <button class="btn-secondary btn-sm" data-view-enquiry="${esc(e.id)}"><i class="fas fa-eye"></i> View</button>
              ${renderWaBadge(e.wa_status)}
            </td>
          </tr>`
        )
        .join('');
    }

    document.querySelectorAll('[data-view-enquiry]').forEach((btn) => {
      btn.addEventListener('click', () => openEnquiryModal(btn.dataset.viewEnquiry));
    });
  }

  const enquiryModal = document.getElementById('enquiryModal');
  function openEnquiryModal(id) {
    const e = enquiriesCache.find((item) => item.id === id);
    if (!e) return;
    currentEnquiryId = id;
    document.getElementById('eName').textContent = e.name;
    const phoneEl = document.getElementById('ePhoneLink');
    phoneEl.textContent = e.phone;
    phoneEl.href = 'tel:' + String(e.phone || '').replace(/[^0-9+\-\s()]/g, '');
    document.getElementById('eEmail').textContent = e.email || 'Not Provided';
    document.getElementById('eType').textContent = e.project_type;
    document.getElementById('eDate').textContent = String(e.created_at || '').slice(0, 10);
    document.getElementById('eStatus').value = e.status;
    document.getElementById('eAssignedTo').value = e.assigned_to || '';
    document.getElementById('eFollowUpDate').value = e.follow_up_date || '';
    document.getElementById('eWaStatus').value = e.wa_status || 'pending';
    document.getElementById('eStaffNotes').value = e.staff_notes || '';
    document.getElementById('eMessage').textContent = e.message;
    document.getElementById('eWhatsAppBtn').href = safeHref(
      e.clientWhatsAppUrl || `https://wa.me/91${e.phone.replace(/\D/g, '')}`
    );
    enquiryModal.classList.add('show');
  }

  document.getElementById('closeEnquiryModal').addEventListener('click', () => {
    enquiryModal.classList.remove('show');
  });
  enquiryModal.addEventListener('click', (e) => {
    if (e.target === enquiryModal) enquiryModal.classList.remove('show');
  });

  document.getElementById('eUpdateStatus').addEventListener('click', async () => {
    if (!currentEnquiryId) return;
    try {
      await apiFetch('/enquiries/' + encodeURIComponent(currentEnquiryId), {
        method: 'PATCH',
        body: {
          status: document.getElementById('eStatus').value,
          assignedTo: document.getElementById('eAssignedTo').value || null,
          followUpDate: document.getElementById('eFollowUpDate').value || null,
          waStatus: document.getElementById('eWaStatus').value,
          staffNotes: document.getElementById('eStaffNotes').value.trim(),
        },
      });
      enquiryModal.classList.remove('show');
      await Promise.all([loadEnquiries(), loadSummaryStats()]);
      showToast('Enquiry updated.');
    } catch (err) {
      showToast(err.message || 'Could not update enquiry.', true);
    }
  });

  document.getElementById('eDelete').addEventListener('click', async () => {
    if (!currentEnquiryId) return;
    try {
      await apiFetch('/enquiries/' + encodeURIComponent(currentEnquiryId), { method: 'DELETE' });
      enquiryModal.classList.remove('show');
      await Promise.all([loadEnquiries(), loadSummaryStats()]);
      showToast('Enquiry deleted.');
    } catch (err) {
      showToast(err.message || 'Could not delete enquiry.', true);
    }
  });

  let searchTimer = null;
  document.getElementById('enquirySearch').addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => loadEnquiries().catch((e) => showToast(e.message, true)), 250);
  });
  ['enquiryStatusFilter', 'enquiryFollowUpFilter', 'enquiryAssigneeFilter'].forEach((id) => {
    document.getElementById(id).addEventListener('change', () => {
      loadEnquiries().catch((e) => showToast(e.message, true));
    });
  });

  // CSV EXPORT
  document.getElementById('exportCsvBtn').addEventListener('click', async () => {
    try {
      const qs = getEnquiryFilterParams().toString();
      const res = await fetch(API_BASE + '/enquiries/export.csv' + (qs ? '?' + qs : ''), {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('CSV export failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `shree-datta-enquiries-${getTodayIso()}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('CSV exported.');
    } catch (err) {
      showToast(err.message || 'CSV export failed.', true);
    }
  });

  /* ===== CUSTOMERS TAB ===== */
  async function loadCustomers() {
    const search = document.getElementById('customerSearch').value.trim();
    const qs = search ? '?search=' + encodeURIComponent(search) : '';
    const res = await apiFetch('/customers' + qs);
    customersCache = res.data || [];
    const tbody = document.getElementById('customersBody');
    if (customersCache.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No customers recorded yet.</td></tr>';
      return;
    }
    tbody.innerHTML = customersCache
      .map(
        (c) => `
        <tr>
          <td><strong>${esc(c.full_name)}</strong></td>
          <td>${esc(c.phone)}</td>
          <td>${esc(c.email || 'N/A')}</td>
          <td>${esc(c.location)}</td>
          <td>${esc(c.enquiry_count)} enquiries · ${esc(c.project_count)} projects</td>
          <td>${currentUser?.role === 'admin' ? `<button class="btn-danger btn-sm" data-del-customer="${esc(c.id)}"><i class="fas fa-trash"></i></button>` : '—'}</td>
        </tr>`
      )
      .join('');
    tbody.querySelectorAll('[data-del-customer]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await apiFetch('/customers/' + encodeURIComponent(btn.dataset.delCustomer), { method: 'DELETE' });
          await loadCustomers();
          showToast('Customer deleted.');
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });
  }

  document.getElementById('customerSearch').addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => loadCustomers().catch((e) => showToast(e.message, true)), 250);
  });

  document.getElementById('addCustomerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/customers', {
        method: 'POST',
        body: {
          fullName: document.getElementById('custName').value.trim(),
          phone: document.getElementById('custPhone').value.trim(),
          email: document.getElementById('custEmail').value.trim(),
          location: document.getElementById('custLocation').value.trim() || 'Kolhapur',
        },
      });
      e.target.reset();
      await loadCustomers();
      showToast('Customer added.');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  /* ===== PROJECTS TAB ===== */
  async function loadProjects() {
    const res = await apiFetch('/projects');
    projectsCache = res.data || [];
    const tbody = document.getElementById('projectsBody');
    if (projectsCache.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No projects created yet.</td></tr>';
      return;
    }
    tbody.innerHTML = projectsCache
      .map(
        (p) => `
        <tr>
          <td><strong>${esc(p.title)}</strong><br><small style="color:var(--slate-light);">${esc(p.location)}</small></td>
          <td>${esc(p.category)}</td>
          <td>${esc(p.assigned_engineer_name || 'Unassigned')}</td>
          <td>
            <select class="status-select" data-proj-status="${esc(p.id)}">
              ${['Planning', 'Design', 'Working Drawings', 'Execution', 'Completed']
                .map((s) => `<option value="${esc(s)}" ${p.status === s ? 'selected' : ''}>${esc(s)}</option>`)
                .join('')}
            </select>
          </td>
          <td><button class="btn-secondary btn-sm" data-proj-pub="${esc(p.id)}" data-pub-val="${p.is_published ? '1' : '0'}">${p.is_published ? 'Published' : 'Draft'}</button></td>
          <td>${currentUser?.role === 'admin' ? `<button class="btn-danger btn-sm" data-del-project="${esc(p.id)}"><i class="fas fa-trash"></i></button>` : '—'}</td>
        </tr>`
      )
      .join('');

    tbody.querySelectorAll('[data-proj-status]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        try {
          await apiFetch('/projects/' + encodeURIComponent(sel.dataset.projStatus), {
            method: 'PATCH',
            body: { status: sel.value },
          });
          showToast('Project status updated.');
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });

    tbody.querySelectorAll('[data-proj-pub]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const nextVal = btn.dataset.pubVal !== '1';
        try {
          await apiFetch('/projects/' + encodeURIComponent(btn.dataset.projPub), {
            method: 'PATCH',
            body: { isPublished: nextVal },
          });
          await loadProjects();
          showToast(nextVal ? 'Project published to portfolio.' : 'Project moved to draft.');
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });

    tbody.querySelectorAll('[data-del-project]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await apiFetch('/projects/' + encodeURIComponent(btn.dataset.delProject), { method: 'DELETE' });
          await loadProjects();
          showToast('Project deleted.');
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });
  }

  document.getElementById('addProjectForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/projects', {
        method: 'POST',
        body: {
          title: document.getElementById('projTitle').value.trim(),
          category: document.getElementById('projCategory').value,
          location: document.getElementById('projLocation').value.trim() || 'Kolhapur',
          assignedEngineerId: document.getElementById('projEngineer').value || null,
          isPublished: document.getElementById('projPublished').checked,
        },
      });
      e.target.reset();
      await loadProjects();
      showToast('Project created.');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  /* ===== ADMIN PANEL (ADMIN ROLE ONLY) ===== */
  async function loadAdminPanel() {
    if (currentUser?.role !== 'admin') return;
    try {
      const [stats, staffRes, logsRes] = await Promise.all([
        apiFetch('/admin/stats'),
        apiFetch('/admin/staff'),
        apiFetch('/admin/audit-logs?limit=25'),
      ]);

      const t = stats.totals;
      document.getElementById('adminStatsRow').innerHTML = `
        <div class="admin-mini-stat"><span>Customers</span><strong>${esc(t.customers)}</strong></div>
        <div class="admin-mini-stat"><span>Projects</span><strong>${esc(t.projects)}</strong></div>
        <div class="admin-mini-stat"><span>Published</span><strong>${esc(t.publishedProjects)}</strong></div>
        <div class="admin-mini-stat"><span>Active Staff</span><strong>${esc(t.activeUsers)}</strong></div>
        <div class="admin-mini-stat"><span>AI Chats</span><strong>${esc(t.aiConversations)}</strong></div>
        <div class="admin-mini-stat"><span>AI Messages</span><strong>${esc(t.aiMessages)}</strong></div>
      `;

      const staffBody = document.getElementById('adminStaffBody');
      staffBody.innerHTML = (staffRes.data || [])
        .map(
          (u) => `
          <tr>
            <td><strong>${esc(u.full_name)}</strong></td>
            <td>${esc(u.email)}</td>
            <td>${esc(u.role)}</td>
            <td>${u.is_active ? 'Active' : 'Disabled'}</td>
            <td class="enquiry-actions-cell">
              ${u.id !== currentUser.id
                ? `<button class="btn-secondary btn-sm" data-toggle-staff="${esc(u.id)}" data-active="${u.is_active ? '1' : '0'}">${u.is_active ? 'Disable' : 'Enable'}</button>
                   <button class="btn-danger btn-sm" data-del-staff="${esc(u.id)}"><i class="fas fa-trash"></i></button>`
                : '<small style="color:var(--slate-light);">Current Admin</small>'}
            </td>
          </tr>`
        )
        .join('');

      staffBody.querySelectorAll('[data-toggle-staff]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await apiFetch('/admin/staff/' + encodeURIComponent(btn.dataset.toggleStaff), {
              method: 'PATCH',
              body: { isActive: btn.dataset.active !== '1' },
            });
            await Promise.all([loadAdminPanel(), loadStaffOptions()]);
            showToast('Staff status updated.');
          } catch (err) {
            showToast(err.message, true);
          }
        });
      });

      staffBody.querySelectorAll('[data-del-staff]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await apiFetch('/admin/staff/' + encodeURIComponent(btn.dataset.delStaff), { method: 'DELETE' });
            await Promise.all([loadAdminPanel(), loadStaffOptions()]);
            showToast('Staff account deleted.');
          } catch (err) {
            showToast(err.message, true);
          }
        });
      });

      const auditBody = document.getElementById('adminAuditBody');
      const logs = logsRes.data || [];
      auditBody.innerHTML =
        logs.length === 0
          ? '<tr><td colspan="4" class="empty-state">No audit events recorded yet.</td></tr>'
          : logs
              .map(
                (l) => `
                <tr>
                  <td>${esc(String(l.created_at || '').slice(0, 19).replace('T', ' '))}</td>
                  <td><strong>${esc(l.action)}</strong></td>
                  <td>${esc(l.entity_type)}</td>
                  <td>${esc(l.actor_email || 'Public / System')}</td>
                </tr>`
              )
              .join('');
    } catch (err) {
      showToast(err.message || 'Could not load admin panel.', true);
    }
  }

  document.getElementById('addStaffForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/staff', {
        method: 'POST',
        body: {
          fullName: document.getElementById('newStaffName').value.trim(),
          email: document.getElementById('newStaffEmail').value.trim(),
          password: document.getElementById('newStaffPassword').value,
          role: document.getElementById('newStaffRole').value,
        },
      });
      e.target.reset();
      await Promise.all([loadAdminPanel(), loadStaffOptions()]);
      showToast('Staff account created.');
    } catch (err) {
      showToast(err.message || 'Could not create staff account.', true);
    }
  });

  async function loadAllPortalData() {
    try {
      await Promise.all([loadStaffOptions(), loadSummaryStats(), loadEnquiries(), loadCustomers(), loadProjects()]);
    } catch (err) {
      showToast(err.message || 'Failed loading portal data.', true);
    }
  }
})();
