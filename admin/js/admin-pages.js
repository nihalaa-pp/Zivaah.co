/* ==========================================================================
   Zivaah Admin Pages Controllers (CRUD, Video/Reel Uploads, Orders)
   ========================================================================== */
(() => {
  'use strict';

  const A = () => window.ZivaahAdmin;

  async function compressImageIfLarge(file, maxDim = 1600, quality = 0.86) {
    if (!file || !(file instanceof File) || !/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      return file;
    }
    if (file.size <= 900 * 1024) return file;
    try {
      const img = await new Promise((resolve, reject) => {
        const image = new Image();
        const url = URL.createObjectURL(file);
        image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
        image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode failed')); };
        image.src = url;
      });
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;
      ctx.drawImage(img, 0, 0, w, h);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (!blob || blob.size >= file.size) return file;
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'dress-photo';
      return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
    } catch (_) {
      return file;
    }
  }

  function setFormStatus(statusEl, msg, type = 'info') {
    if (!statusEl) return;
    if (!msg) {
      statusEl.style.display = 'none';
      return;
    }
    statusEl.className = `m-alert m-alert-${type}`;
    statusEl.textContent = msg;
    statusEl.style.display = 'block';
  }

  async function submitMultipartForm({ form, url, submitBtn, statusEl, redirectUrl }) {
    if (submitBtn?.disabled) return;
    setFormStatus(statusEl, '');
    const videoUrlInp = form.elements.video_url;
    if (videoUrlInp && videoUrlInp.value.trim() && !/^https?:\/\//i.test(videoUrlInp.value.trim())) {
      videoUrlInp.value = `https://${videoUrlInp.value.trim()}`;
    }

    if (!form.checkValidity()) {
      const bad = form.querySelector(':invalid');
      const label = bad?.closest('.m-field, .m-upload-box')?.querySelector('label')?.textContent?.replace('*', '')?.trim() || bad?.name || 'Required field';
      const errMsg = `Please check "${label}": ${bad?.validationMessage || 'Invalid value'}`;
      setFormStatus(statusEl, errMsg, 'error');
      A().showAlert(errMsg, 'error');
      bad?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      bad?.focus?.();
      return;
    }

    const origText = submitBtn ? submitBtn.textContent : 'Save';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving Changes...';
    }
    setFormStatus(statusEl, 'Optimizing photos & saving to Zivaah server...', 'info');
    const slowTimer = setTimeout(() => {
      if (submitBtn?.disabled) {
        setFormStatus(statusEl, 'Still saving — free Render server wakes up in ~30s on first request...', 'info');
      }
    }, 4000);

    try {
      const fd = new FormData(form);
      for (const fieldName of ['primary_image', 'secondary_image', 'thumbnail']) {
        const f = fd.get(fieldName);
        if (f instanceof File && f.size > 0) {
          fd.set(fieldName, await compressImageIfLarge(f));
        }
      }
      if (fd.has('gallery_files')) {
        const gFiles = fd.getAll('gallery_files').filter((f) => f instanceof File && f.size > 0);
        fd.delete('gallery_files');
        for (const gf of gFiles) {
          fd.append('gallery_files', await compressImageIfLarge(gf));
        }
      }

      const res = await A().adminFetch(url, {
        method: 'POST',
        body: fd,
        onReauthStart: () => {
          clearTimeout(slowTimer);
          setFormStatus(statusEl, 'Session expired — sign in inside the popup to save your edits without losing data.', 'info');
        },
        onReauthSuccess: () => {
          setFormStatus(statusEl, 'Signed in! Saving changes to Zivaah server...', 'info');
        },
      });
      clearTimeout(slowTimer);
      setFormStatus(statusEl, res.message, 'success');
      A().showAlert(res.message, 'success');
      setTimeout(() => { window.location.href = redirectUrl; }, 650);
    } catch (err) {
      clearTimeout(slowTimer);
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = origText;
      }
      setFormStatus(statusEl, err.message, 'error');
      A().showAlert(err.message, 'error');
    }
  }

  function initLogin() {
    if (A().getToken()) { window.location.href = 'index.html'; return; }
    document.getElementById('store-back-link').href = `${A().STORE_URL}/index.html`;
    // Pre-wake backend (helps Render free tier spin up while admin types credentials)
    fetch(`${A().API_BASE}/health/`, { mode: 'cors' }).catch(() => {});

    const form = document.getElementById('admin-login-form');
    const err = document.getElementById('admin-login-error');
    const submitBtn = form?.querySelector('button[type="submit"]');
    const defaultBtnText = submitBtn ? submitBtn.textContent : 'Sign In to Zivaah Admin';

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (submitBtn?.disabled) return;
      err.style.display = 'none';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Signing In...';
      }
      const slowHintTimer = setTimeout(() => {
        if (submitBtn && submitBtn.disabled) {
          submitBtn.textContent = 'Waking server, please wait...';
        }
      }, 3500);
      try {
        const res = await A().adminFetch('/api/manage/login/', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(new FormData(form))),
        });
        clearTimeout(slowHintTimer);
        A().setToken(res.token);
        A().setUser(res.user);
        window.location.href = 'index.html';
      } catch (e2) {
        clearTimeout(slowHintTimer);
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = defaultBtnText;
        }
        err.textContent = e2.message;
        err.style.display = 'block';
      }
    });
  }

  async function initDashboard() {
    A().renderShell('dashboard', 'Store Overview');
    const res = await A().adminFetch('/api/manage/dashboard/');
    const s = res.stats;
    document.getElementById('kpi-dresses').textContent = s.dress_count;
    document.getElementById('kpi-dresses-sub').textContent = `${s.active_dress_count} active in storefront`;
    document.getElementById('kpi-reels').textContent = s.reel_count;
    document.getElementById('kpi-orders').textContent = s.order_count;
    document.getElementById('kpi-orders-sub').textContent = `${s.pending_orders} awaiting dispatch`;
    document.getElementById('kpi-revenue').textContent = A().formatINR(s.total_revenue);
    document.getElementById('kpi-cats-sub').textContent = `Across ${s.category_count} categories`;

    document.getElementById('dash-dresses').innerHTML = res.recent_dresses.map((d) => `
      <div class="m-mini-row">
        <img src="${A().escapeHtml(d.primary_image)}" alt="" />
        <div class="m-mini-info">
          <strong>${A().escapeHtml(d.name)}</strong>
          <span>${A().escapeHtml(d.category.name)} &bull; ${A().formatINR(d.price)} ${d.discount_percent ? `(${d.discount_percent}% OFF)` : ''}</span>
        </div>
        <a href="dress-form.html?id=${d.id}" class="m-chip-btn">Edit</a>
      </div>
    `).join('') || '<p class="muted">No dresses yet.</p>';

    document.getElementById('dash-reels').innerHTML = res.recent_reels.map((r) => `
      <div class="m-mini-row">
        ${r.poster_url ? `<img src="${A().escapeHtml(r.poster_url)}" alt="" />` : ''}
        <div class="m-mini-info">
          <strong>${A().escapeHtml(r.title)}</strong>
          <span>${r.dress ? `Linked: ${A().escapeHtml(r.dress.name)}` : 'Unlinked'} &bull; ${r.views_count} views</span>
        </div>
        <a href="reel-form.html?id=${r.id}" class="m-chip-btn">Edit</a>
      </div>
    `).join('') || '<p class="muted">No reels uploaded yet.</p>';

    document.getElementById('dash-orders').innerHTML = res.recent_orders.length ? `
      <div class="m-table-wrap"><table class="m-table">
        <thead><tr><th>Order #</th><th>Customer</th><th>City</th><th>Total</th><th>Status</th><th></th></tr></thead>
        <tbody>${res.recent_orders.map((o) => `
          <tr>
            <td><strong>${A().escapeHtml(o.order_number)}</strong></td>
            <td>${A().escapeHtml(o.full_name)}</td><td>${A().escapeHtml(o.city)}</td>
            <td><strong>${A().formatINR(o.total_amount)}</strong></td>
            <td><span class="m-status m-status-${A().escapeHtml(o.status.toLowerCase())}">${A().escapeHtml(o.status)}</span></td>
            <td><a href="order-detail.html?id=${o.id}" class="m-chip-btn">Manage</a></td>
          </tr>
        `).join('')}</tbody>
      </table></div>
    ` : '<p class="muted">No customer orders placed yet.</p>';
  }

  async function initDresses() {
    A().renderShell('dresses', 'Dresses & Stock Catalog');
    const loadList = async () => {
      const q = document.getElementById('d-search-q').value.trim();
      const cat = document.getElementById('d-search-cat').value;
      const qs = new URLSearchParams();
      if (q) qs.set('q', q);
      if (cat) qs.set('category', cat);
      const res = await A().adminFetch(`/api/manage/dresses/?${qs.toString()}`);

      const catSel = document.getElementById('d-search-cat');
      if (catSel.options.length <= 1) {
        res.categories.forEach((c) => {
          const opt = document.createElement('option');
          opt.value = c.slug;
          opt.textContent = c.name;
          if (c.slug === cat) opt.selected = true;
          catSel.appendChild(opt);
        });
      }

      document.getElementById('dresses-tbody').innerHTML = res.dresses.map((d) => `
        <tr>
          <td><div class="m-product-cell"><img src="${A().escapeHtml(d.primary_image)}" alt="" /><div><strong>${A().escapeHtml(d.name)}</strong><span class="muted">SKU: ${A().escapeHtml(d.sku)} &bull; ${A().escapeHtml(d.fabric)}</span></div></div></td>
          <td>${A().escapeHtml(d.category.name)}</td>
          <td><strong>${A().formatINR(d.price)}</strong>${d.mrp > d.price ? `<div class="m-offer-sub">MRP ${A().formatINR(d.mrp)} <span class="m-off-badge">${d.discount_percent}% OFF</span></div>` : ''}</td>
          <td><div class="m-media-badges"><span class="m-tag">Photo</span>${d.has_video ? '<span class="m-tag m-tag-gold">▶ Video</span>' : ''}</div></td>
          <td><div class="m-media-badges">${d.is_trending ? '<span class="m-tag">Trending</span>' : ''}${d.is_new_arrival ? '<span class="m-tag">New</span>' : ''}${d.is_flash_deal ? '<span class="m-tag m-tag-burgundy">Flash Offer</span>' : ''}</div></td>
          <td><button type="button" class="m-status-btn js-toggle-dress ${d.is_active ? 'is-on' : 'is-off'}" data-id="${d.id}">${d.is_active ? 'Live' : 'Hidden'}</button></td>
          <td><div class="m-action-row">
            <a href="${A().escapeHtml(A().STORE_URL)}/dress.html?slug=${A().escapeHtml(d.slug)}" target="_blank" class="m-chip-btn">View</a>
            <a href="dress-form.html?id=${d.id}" class="m-chip-btn m-chip-gold">Edit</a>
            <button type="button" class="m-chip-btn m-chip-danger js-del-dress" data-id="${d.id}" data-name="${A().escapeHtml(d.name)}">Delete</button>
          </div></td>
        </tr>
      `).join('') || '<tr><td colspan="7" style="text-align:center;padding:2rem;">No dresses found.</td></tr>';
    };

    await loadList();
    document.getElementById('d-filter-form')?.addEventListener('submit', (e) => { e.preventDefault(); loadList(); });
    document.getElementById('dresses-tbody')?.addEventListener('click', async (e) => {
      const tb = e.target.closest('.js-toggle-dress');
      if (tb) {
        await A().adminFetch(`/api/manage/dresses/${tb.dataset.id}/toggle/`, { method: 'POST' });
        loadList();
        return;
      }
      const db = e.target.closest('.js-del-dress');
      if (db && confirm(`Delete "${db.dataset.name}"?`)) {
        const res = await A().adminFetch(`/api/manage/dresses/${db.dataset.id}/`, { method: 'DELETE' });
        A().showAlert(res.message);
        loadList();
      }
    });
  }

  async function initDressForm() {
    const id = new URLSearchParams(window.location.search).get('id');
    A().renderShell('dresses', id ? 'Edit Dress' : 'Add New Dress');
    const form = document.getElementById('dress-form');

    let dress = null;
    let cats = [], cols = [];
    if (id) {
      const res = await A().adminFetch(`/api/manage/dresses/${id}/`);
      dress = res.dress;
      cats = res.categories;
      cols = res.collections;
      document.getElementById('m-page-title').textContent = `Edit Dress: ${dress.name}`;
      document.getElementById('df-submit-btn').textContent = 'Save Dress Changes';
    } else {
      const res = await A().adminFetch('/api/manage/categories/');
      cats = res.categories;
      cols = res.collections;
    }

    document.getElementById('df-category').innerHTML = cats.map((c) =>
      `<option value="${c.id}" ${dress && dress.category_id === c.id ? 'selected' : ''}>${A().escapeHtml(c.name)}</option>`
    ).join('');
    document.getElementById('df-collection').innerHTML = '<option value="">-- Optional --</option>' + cols.map((col) =>
      `<option value="${col.id}" ${dress && dress.collection_id === col.id ? 'selected' : ''}>${A().escapeHtml(col.name)}</option>`
    ).join('');

    const stockMap = { XS: 6, S: 12, M: 16, L: 12, XL: 8, XXL: 4 };
    if (dress) {
      (dress.variants || []).forEach((v) => { stockMap[v.size] = v.stock; });
      ['name', 'sku', 'brand_line', 'short_description', 'description', 'fabric', 'occasion', 'fit_type', 'neckline', 'care_instructions', 'color_name', 'color_hex', 'video_url'].forEach((k) => {
        if (form.elements[k] && dress[k] !== undefined) form.elements[k].value = dress[k];
      });
      form.elements.price.value = Math.round(dress.price);
      form.elements.mrp.value = Math.round(dress.mrp);
      form.elements.is_active.checked = dress.is_active;
      form.elements.is_trending.checked = dress.is_trending;
      form.elements.is_new_arrival.checked = dress.is_new_arrival;
      form.elements.is_bestseller.checked = dress.is_bestseller;
      form.elements.is_flash_deal.checked = dress.is_flash_deal;

      if (dress.primary_image) {
        const p = document.getElementById('prev-primary');
        p.src = dress.primary_image; p.classList.remove('is-hidden');
        document.getElementById('inp-primary-img').required = false;
      }
      if (dress.secondary_image) {
        const s = document.getElementById('prev-secondary');
        s.src = dress.secondary_image; s.classList.remove('is-hidden');
      }
      if (dress.video_file_url) {
        document.getElementById('df-existing-video').innerHTML = `
          <video src="${A().escapeHtml(dress.video_file_url)}" controls muted playsinline style="max-height:170px;border-radius:10px;margin-top:0.5rem;"></video>
          <label style="display:block;margin-top:0.35rem;"><input type="checkbox" name="clear_video" value="1" /> Remove uploaded video</label>
        `;
      }
      if (dress.gallery_images?.length) {
        document.getElementById('df-existing-gallery').innerHTML = dress.gallery_images.map((g) => `
          <label class="m-gal-chip"><img src="${A().escapeHtml(g.url)}" alt="" /><span><input type="checkbox" name="delete_gallery_ids" value="${g.id}" /> Remove</span></label>
        `).join('');
      }
    }

    document.getElementById('df-stock-grid').innerHTML = ['XS', 'S', 'M', 'L', 'XL', 'XXL'].map((sz) => `
      <div class="m-stock-cell"><label>${sz}</label><input type="number" min="0" name="stock_${sz}" value="${stockMap[sz]}" /></div>
    `).join('');

    const updOffer = () => {
      const p = parseFloat(form.elements.price.value || 0);
      const m = parseFloat(form.elements.mrp.value || 0);
      document.getElementById('offer-pct-text').textContent = (m > p && p > 0)
        ? `${Math.round(((m - p) / m) * 100)}% OFF (Save ₹${Math.round(m - p)})`
        : 'No discount badge';
    };
    form.elements.price.addEventListener('input', updOffer);
    form.elements.mrp.addEventListener('input', updOffer);
    updOffer();

    form.querySelectorAll('input[type="file"][data-preview]').forEach((inp) => {
      inp.addEventListener('change', (e) => {
        const f = e.target.files?.[0];
        const img = document.getElementById(inp.dataset.preview);
        if (f && img) { img.src = URL.createObjectURL(f); img.classList.remove('is-hidden'); }
      });
    });

    const submitBtn = document.getElementById('df-submit-btn');
    const statusEl = document.getElementById('df-form-status');
    form.addEventListener('focusin', () => A().keepServerAwake());
    form.addEventListener('change', () => A().keepServerAwake());
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      submitMultipartForm({
        form,
        url: id ? `/api/manage/dresses/${id}/` : '/api/manage/dresses/',
        submitBtn,
        statusEl,
        redirectUrl: 'dresses.html',
      });
    });
  }

  async function initReels() {
    A().renderShell('reels', 'Style Reels & Video Shorts');
    const load = async () => {
      const res = await A().adminFetch('/api/manage/reels/');
      const grid = document.getElementById('m-reels-grid');
      grid.innerHTML = res.reels.map((r) => `
        <article class="m-reel-card">
          <div class="m-reel-preview">
            ${r.video_src ? `<video src="${A().escapeHtml(r.video_src)}" poster="${A().escapeHtml(r.poster_url || '')}" muted loop playsinline controls preload="metadata"></video>`
              : (r.embed_url ? `<iframe src="${A().escapeHtml(r.embed_url)}" allowfullscreen></iframe>` : `<img src="${A().escapeHtml(r.poster_url || '')}" alt="" />`)}
            <span class="m-reel-dur">${A().escapeHtml(r.duration_label)}</span>
            ${!r.is_active ? '<span class="m-reel-hidden-pill">Hidden</span>' : ''}
          </div>
          <div class="m-reel-body">
            <h4>${A().escapeHtml(r.title)}</h4>
            <p class="muted">${A().escapeHtml(r.caption || 'No caption')}</p>
            <div class="m-reel-linked">${r.dress ? `Linked: <strong>${A().escapeHtml(r.dress.name)}</strong>` : '<span class="muted">No dress linked</span>'}</div>
            <div class="m-reel-actions">
              <a href="reel-form.html?id=${r.id}" class="m-chip-btn m-chip-gold">Edit</a>
              <button type="button" class="m-chip-btn m-chip-danger js-del-reel" data-id="${r.id}">Delete</button>
            </div>
          </div>
        </article>
      `).join('') || '<p class="muted">No reels uploaded yet.</p>';
    };
    await load();
    document.getElementById('m-reels-grid')?.addEventListener('click', async (e) => {
      const btn = e.target.closest('.js-del-reel');
      if (btn && confirm('Delete this Reel?')) {
        const res = await A().adminFetch(`/api/manage/reels/${btn.dataset.id}/`, { method: 'DELETE' });
        A().showAlert(res.message);
        load();
      }
    });
  }

  async function initReelForm() {
    const id = new URLSearchParams(window.location.search).get('id');
    A().renderShell('reels', id ? 'Edit Dress Reel' : 'Upload Dress Reel / Video Short');
    const form = document.getElementById('reel-form');
    let reel = null, dresses = [];
    if (id) {
      const res = await A().adminFetch(`/api/manage/reels/${id}/`);
      reel = res.reel; dresses = res.dresses;
      document.getElementById('rf-submit-btn').textContent = 'Save Reel Changes';
    } else {
      const res = await A().adminFetch('/api/manage/reels/');
      dresses = res.dresses;
    }

    document.getElementById('rf-dress').innerHTML = '<option value="">-- Optional: Select Dress --</option>' +
      dresses.map((d) => `<option value="${d.id}" ${reel && reel.dress_id === d.id ? 'selected' : ''}>${A().escapeHtml(d.name)} (${A().formatINR(d.price)})</option>`).join('');

    if (reel) {
      form.elements.title.value = reel.title;
      form.elements.caption.value = reel.caption;
      form.elements.video_url.value = reel.video_url || '';
      form.elements.duration_label.value = reel.duration_label || '0:15';
      form.elements.display_order.value = reel.display_order || 0;
      form.elements.is_active.checked = reel.is_active;
      if (reel.video_src) {
        document.getElementById('rf-preview-box').innerHTML = `<video src="${A().escapeHtml(reel.video_src)}" controls muted playsinline style="width:100%;border-radius:12px;max-height:260px;background:#000;"></video>`;
      }
    }

    const submitBtn = document.getElementById('rf-submit-btn');
    const statusEl = document.getElementById('rf-form-status');
    form.addEventListener('focusin', () => A().keepServerAwake());
    form.addEventListener('change', () => A().keepServerAwake());
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      submitMultipartForm({
        form,
        url: id ? `/api/manage/reels/${id}/` : '/api/manage/reels/',
        submitBtn,
        statusEl,
        redirectUrl: 'reels.html',
      });
    });
  }

  async function initCategories() {
    A().renderShell('categories', 'Categories & Capsule Collections');
    const load = async () => {
      const res = await A().adminFetch('/api/manage/categories/');
      document.getElementById('cat-list').innerHTML = res.categories.map((c) => `
        <div class="m-mini-row">
          ${c.image ? `<img src="${A().escapeHtml(c.image)}" alt="" />` : ''}
          <div class="m-mini-info"><strong>${A().escapeHtml(c.name)}</strong><span>${A().escapeHtml(c.subtitle)}</span></div>
          <button type="button" class="m-chip-btn m-chip-danger js-del-cat" data-entity="category" data-id="${c.id}">Delete</button>
        </div>
      `).join('');
      document.getElementById('col-list').innerHTML = res.collections.map((c) => `
        <div class="m-mini-row">
          ${c.banner_image ? `<img src="${A().escapeHtml(c.banner_image)}" alt="" />` : ''}
          <div class="m-mini-info"><strong>${A().escapeHtml(c.name)}</strong><span>${A().escapeHtml(c.accent_badge)} &bull; ${A().escapeHtml(c.tagline)}</span></div>
          <button type="button" class="m-chip-btn m-chip-danger js-del-cat" data-entity="collection" data-id="${c.id}">Delete</button>
        </div>
      `).join('');
    };
    await load();
    document.getElementById('cat-create-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      try {
        const res = await A().adminFetch('/api/manage/categories/', { method: 'POST', body: new FormData(form) });
        A().showAlert(res.message); form.reset(); load();
      } catch (err) { A().showAlert(err.message, 'error'); }
    });
    document.getElementById('col-create-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      try {
        const res = await A().adminFetch('/api/manage/categories/', { method: 'POST', body: new FormData(form) });
        A().showAlert(res.message); form.reset(); load();
      } catch (err) { A().showAlert(err.message, 'error'); }
    });
    document.getElementById('manage-content')?.addEventListener('click', async (e) => {
      const btn = e.target.closest('.js-del-cat');
      if (btn && confirm('Delete this item?')) {
        const res = await A().adminFetch(`/api/manage/categories/${btn.dataset.entity}/${btn.dataset.id}/`, { method: 'DELETE' });
        A().showAlert(res.message); load();
      }
    });
  }

  async function initBanners() {
    A().renderShell('banners', 'Home Page Hero Banners');
    const load = async () => {
      const res = await A().adminFetch('/api/manage/banners/');
      document.getElementById('banners-list').innerHTML = res.banners.map((b) => `
        <div class="m-mini-row">
          <img src="${A().escapeHtml(b.image)}" alt="" style="width:92px;height:58px;" />
          <div class="m-mini-info"><strong>${A().escapeHtml(b.title)}</strong><span>${A().escapeHtml(b.eyebrow)}</span></div>
          <div class="m-action-row">
            <button type="button" class="m-status-btn js-tog-b ${b.is_active ? 'is-on' : 'is-off'}" data-id="${b.id}">${b.is_active ? 'Live' : 'Hidden'}</button>
            <button type="button" class="m-chip-btn m-chip-danger js-del-b" data-id="${b.id}">Delete</button>
          </div>
        </div>
      `).join('');
    };
    await load();
    document.getElementById('banner-create-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await A().adminFetch('/api/manage/banners/', { method: 'POST', body: new FormData(e.currentTarget) });
      A().showAlert(res.message); e.currentTarget.reset(); load();
    });
    document.getElementById('banners-list')?.addEventListener('click', async (e) => {
      const t = e.target.closest('.js-tog-b');
      if (t) { await A().adminFetch(`/api/manage/banners/${t.dataset.id}/`, { method: 'POST' }); load(); return; }
      const d = e.target.closest('.js-del-b');
      if (d && confirm('Delete banner?')) { const res = await A().adminFetch(`/api/manage/banners/${d.dataset.id}/`, { method: 'DELETE' }); A().showAlert(res.message); load(); }
    });
  }

  async function initOrders() {
    A().renderShell('orders', 'Customer Orders');
    const st = new URLSearchParams(window.location.search).get('status') || '';
    const res = await A().adminFetch(`/api/manage/orders/${st ? `?status=${encodeURIComponent(st)}` : ''}`);
    document.getElementById('orders-tbody').innerHTML = res.orders.map((o) => `
      <tr>
        <td><strong>${A().escapeHtml(o.order_number)}</strong><div class="muted">${A().escapeHtml(o.created_at)}</div></td>
        <td><strong>${A().escapeHtml(o.full_name)}</strong><div class="muted">${A().escapeHtml(o.email)}</div></td>
        <td>${A().escapeHtml(o.phone)}<div class="muted">${A().escapeHtml(o.city)}, ${A().escapeHtml(o.state)}</div></td>
        <td>${o.items.length} dress(es)</td>
        <td><strong>${A().formatINR(o.total_amount)}</strong></td>
        <td>${A().escapeHtml(o.payment_method)}</td>
        <td><span class="m-status m-status-${A().escapeHtml(o.status.toLowerCase())}">${A().escapeHtml(o.status)}</span></td>
        <td><a href="order-detail.html?id=${o.id}" class="m-chip-btn m-chip-gold">Details</a></td>
      </tr>
    `).join('') || '<tr><td colspan="8" style="text-align:center;padding:2rem;">No orders found.</td></tr>';
  }

  async function initOrderDetail() {
    const id = new URLSearchParams(window.location.search).get('id');
    if (!id) { window.location.href = 'orders.html'; return; }
    A().renderShell('orders', 'Order Details');
    const res = await A().adminFetch(`/api/manage/orders/${id}/`);
    const o = res.order;
    document.getElementById('m-page-title').textContent = `Order ${o.order_number}`;
    document.getElementById('od-items').innerHTML = o.items.map((it) => `
      <div class="m-mini-row">
        ${it.image ? `<img src="${A().escapeHtml(it.image)}" alt="" />` : ''}
        <div class="m-mini-info"><strong>${A().escapeHtml(it.dress_name)}</strong><span>Size ${A().escapeHtml(it.size)} &times; ${it.quantity} &bull; ${A().formatINR(it.unit_price)}</span></div>
        <strong>${A().formatINR(it.line_total)}</strong>
      </div>
    `).join('');
    document.getElementById('od-totals').innerHTML = `
      <div><span>Subtotal</span><span>${A().formatINR(o.subtotal)}</span></div>
      ${o.discount_amount > 0 ? `<div class="discount-row"><span>Promo (${A().escapeHtml(o.promo_code)})</span><span>−${A().formatINR(o.discount_amount)}</span></div>` : ''}
      <div><span>Shipping</span><span>${o.shipping_fee === 0 ? 'FREE' : A().formatINR(o.shipping_fee)}</span></div>
      <div class="summary-grand"><span>Total Amount</span><span>${A().formatINR(o.total_amount)}</span></div>
    `;
    document.getElementById('od-shipping').innerHTML = `
      <p><strong>${A().escapeHtml(o.full_name)}</strong> &bull; ${A().escapeHtml(o.phone)} &bull; ${A().escapeHtml(o.email)}</p>
      <p>${A().escapeHtml(o.address_line)}, ${A().escapeHtml(o.city)}, ${A().escapeHtml(o.state)} &ndash; ${A().escapeHtml(o.pincode)}</p>
      <p class="muted">Payment: ${A().escapeHtml(o.payment_label)} &bull; Placed ${A().escapeHtml(o.created_at)}</p>
    `;
    const sel = document.getElementById('od-status-select');
    sel.innerHTML = res.statuses.map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s}</option>`).join('');
    document.getElementById('od-pdf-btn').href = A().invoiceUrl(o.order_number, true);

    document.getElementById('od-status-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const upd = await A().adminFetch(`/api/manage/orders/${id}/`, {
        method: 'POST',
        body: JSON.stringify({ status: sel.value }),
      });
      A().showAlert(upd.message);
    });
  }

  async function initCampaigns() {
    A().renderShell('campaigns', 'Offers, WhatsApp & Email Alerts');
    const load = async () => {
      const res = await A().adminFetch('/api/manage/campaigns/');
      const st = res.channel_status;
      document.getElementById('camp-channel-badges').innerHTML = `
        <span class="m-status ${st.email_configured ? 'is-on' : 'm-status-confirmed'}">Email: ${A().escapeHtml(st.email_provider)}</span>
        <span class="m-status ${st.whatsapp_configured ? 'is-on' : 'm-status-shipped'}">WhatsApp: ${A().escapeHtml(st.whatsapp_provider)}</span>
      `;
      document.getElementById('camp-rec-count').textContent = res.recipients.length;
      document.getElementById('camp-recipients').innerHTML = res.recipients.map((r) => `
        <div class="m-mini-row">
          <div class="m-mini-info">
            <strong>${A().escapeHtml(r.name)} <small class="muted">(${A().escapeHtml(r.source)})</small></strong>
            <span>${A().escapeHtml(r.email || 'No email')}${r.phone ? ` &bull; WhatsApp: ${A().escapeHtml(r.phone)}` : ''}</span>
          </div>
          ${r.has_whatsapp ? `<a href="${A().escapeHtml(r.wa_link)}" target="_blank" class="m-chip-btn m-chip-gold">Send WhatsApp ↗</a>` : '<span class="m-tag">Email Only</span>'}
        </div>
      `).join('') || '<p class="muted">No customer subscribers yet.</p>';

      document.getElementById('camp-logs-tbody').innerHTML = res.logs.map((l) => `
        <tr>
          <td><span class="m-tag ${l.channel === 'WHATSAPP' ? 'm-tag-gold' : ''}">${A().escapeHtml(l.channel)}</span></td>
          <td>${A().escapeHtml(l.trigger)}</td>
          <td><strong>${A().escapeHtml(l.recipient_name)}</strong><div class="muted">${A().escapeHtml(l.recipient)}</div></td>
          <td><code>${A().escapeHtml(l.promo_code || '-')}</code></td>
          <td><span class="m-status ${l.status === 'SENT' ? 'm-status-delivered' : (l.status === 'FAILED' ? 'm-status-cancelled' : 'm-status-confirmed')}">${A().escapeHtml(l.status)}</span></td>
          <td>${A().escapeHtml(l.provider)}${l.error_detail ? `<div class="muted" style="max-width:240px;font-size:0.72rem;">${A().escapeHtml(l.error_detail)}</div>` : ''}</td>
          <td>${A().escapeHtml(l.created_at)}</td>
        </tr>
      `).join('') || '<tr><td colspan="7" style="text-align:center;padding:2rem;">No offer alerts logged yet.</td></tr>';
    };
    await load();

    document.getElementById('campaign-send-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const btn = document.getElementById('camp-submit-btn');
      if (btn) { btn.disabled = true; btn.textContent = 'Sending Offers...'; }
      try {
        const res = await A().adminFetch('/api/manage/campaigns/', {
          method: 'POST',
          body: JSON.stringify({
            subject: form.elements.subject.value,
            headline: form.elements.headline.value,
            promo_code: form.elements.promo_code.value,
            message: form.elements.message.value,
            send_email: form.elements.send_email.checked,
            send_whatsapp: form.elements.send_whatsapp.checked,
          }),
        });
        A().showAlert(res.message);
        setTimeout(load, 400);
      } catch (err) {
        A().showAlert(err.message, 'error');
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Send Offer to Opted-In Customers'; }
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const p = document.body.dataset.page;
    if (p === 'login') initLogin();
    else if (p === 'dashboard') initDashboard();
    else if (p === 'dresses') initDresses();
    else if (p === 'dress-form') initDressForm();
    else if (p === 'reels') initReels();
    else if (p === 'reel-form') initReelForm();
    else if (p === 'categories') initCategories();
    else if (p === 'banners') initBanners();
    else if (p === 'orders') initOrders();
    else if (p === 'order-detail') initOrderDetail();
    else if (p === 'campaigns') initCampaigns();
  });
})();
