/* ==========================================================================
   Zivaah Page-Specific Hydration & Controllers (Decoupled Frontend)
   ========================================================================== */
(() => {
  'use strict';

  const { apiFetch, escapeHtml, formatINR, setToken, invoiceUrl } = window.ZivaahAPI;
  const UI = () => window.ZivaahUI;

  async function initHomePage() {
    const data = await apiFetch('/api/home/');

    // Hero Carousel
    const slidesEl = document.getElementById('hero-slides');
    const dotsEl = document.getElementById('hero-dots');
    if (slidesEl && dotsEl && data.hero_banners.length) {
      slidesEl.innerHTML = data.hero_banners.map((b, i) => `
        <div class="hero-slide ${i === 0 ? 'is-active' : ''}">
          <div class="hero-bg"><img src="${escapeHtml(b.image)}" alt="${escapeHtml(b.title)}" /><div class="hero-scrim"></div></div>
          <div class="container hero-content-wrap">
            <div class="hero-copy">
              ${b.badge_text ? `<div class="hero-badge-pill">${escapeHtml(b.badge_text)}</div>` : ''}
              <span class="hero-eyebrow">${escapeHtml(b.eyebrow)}</span>
              <h1 class="hero-title">${escapeHtml(b.title)}</h1>
              <p class="hero-subtitle">${escapeHtml(b.subtitle)}</p>
              <div class="hero-cta-row">
                <a href="${escapeHtml(b.cta_url)}" class="btn-gold-shimmer">${escapeHtml(b.cta_text)}</a>
                ${b.secondary_cta_text ? `<a href="${escapeHtml(b.secondary_cta_url)}" class="btn-glass-light">${escapeHtml(b.secondary_cta_text)}</a>` : ''}
              </div>
            </div>
            ${i === 0 ? `<div class="hero-brand-seal" aria-hidden="true"><div class="seal-ring"><img src="images/zivaah-brand.jpg" alt="Zivaah Emblem" /></div><span class="seal-caption">9-TO-5 &amp; CASUALS</span></div>` : ''}
          </div>
        </div>
      `).join('');

      dotsEl.innerHTML = data.hero_banners.map((_, i) =>
        `<button type="button" class="hero-dot ${i === 0 ? 'is-active' : ''}" data-target="${i}"><span class="hero-dot-progress"></span></button>`
      ).join('');

      const heroCarousel = document.getElementById('hero-carousel');
      const slides = Array.from(slidesEl.querySelectorAll('.hero-slide'));
      const dots = Array.from(dotsEl.querySelectorAll('.hero-dot'));
      let activeIdx = 0;
      let timer = null;
      const goSlide = (idx) => {
        activeIdx = (idx + slides.length) % slides.length;
        slides.forEach((s, i) => s.classList.toggle('is-active', i === activeIdx));
        dots.forEach((d, i) => {
          d.classList.remove('is-active');
          if (i === activeIdx) { void d.offsetWidth; d.classList.add('is-active'); }
        });
      };
      const startAuto = () => {
        if (timer) clearInterval(timer);
        if (slides.length > 1) timer = setInterval(() => goSlide(activeIdx + 1), 6000);
      };
      heroCarousel.querySelector('.hero-prev')?.addEventListener('click', () => { goSlide(activeIdx - 1); startAuto(); });
      heroCarousel.querySelector('.hero-next')?.addEventListener('click', () => { goSlide(activeIdx + 1); startAuto(); });
      dots.forEach((d) => d.addEventListener('click', () => { goSlide(Number(d.dataset.target)); startAuto(); }));
      let heroTouchX = 0;
      let heroTouchY = 0;
      heroCarousel.addEventListener('touchstart', (e) => {
        heroTouchX = e.touches[0].clientX;
        heroTouchY = e.touches[0].clientY;
      }, { passive: true });
      heroCarousel.addEventListener('touchend', (e) => {
        const dx = e.changedTouches[0].clientX - heroTouchX;
        const dy = e.changedTouches[0].clientY - heroTouchY;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
          goSlide(activeIdx + (dx < 0 ? 1 : -1));
          startAuto();
        }
      }, { passive: true });
      startAuto();
    }

    // Arch Categories
    const catGrid = document.getElementById('home-categories-grid');
    if (catGrid) {
      catGrid.innerHTML = data.categories.map((c) => `
        <a href="shop.html?category=${escapeHtml(c.slug)}" class="category-arch-card">
          <div class="arch-frame"><div class="arch-gold-ring"></div>${c.image ? `<img src="${escapeHtml(c.image)}" alt="${escapeHtml(c.name)}" loading="lazy" />` : ''}</div>
          <h4>${escapeHtml(c.name)}</h4><span>${escapeHtml(c.subtitle)}</span>
        </a>
      `).join('');
      UI().observeReveals(catGrid.parentElement);
    }

    // Tabbed Showcases
    const renderGrid = (id, list) => {
      const el = document.getElementById(id);
      if (el) {
        el.innerHTML = list.map((d) => UI().renderDressCard(d)).join('');
        UI().observeReveals(el);
      }
    };
    renderGrid('grid-trending', data.trending_dresses);
    renderGrid('grid-new', data.new_arrivals);
    renderGrid('grid-bestsellers', data.bestsellers);

    const tabsWrap = document.getElementById('showcase-tabs');
    if (tabsWrap) {
      const btns = Array.from(tabsWrap.querySelectorAll('.tab-btn'));
      const indicator = tabsWrap.querySelector('.tab-indicator');
      const posInd = (btn) => {
        if (!indicator || !btn) return;
        indicator.style.width = `${btn.offsetWidth}px`;
        indicator.style.transform = `translateX(${btn.offsetLeft}px)`;
      };
      requestAnimationFrame(() => posInd(tabsWrap.querySelector('.tab-btn.is-active')));
      window.addEventListener('resize', () => posInd(tabsWrap.querySelector('.tab-btn.is-active')), { passive: true });
      document.fonts?.ready?.then(() => posInd(tabsWrap.querySelector('.tab-btn.is-active')));
      btns.forEach((btn) => btn.addEventListener('click', () => {
        btns.forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        posInd(btn);
        document.querySelectorAll('.tab-panel').forEach((p) => {
          const match = p.id === btn.dataset.tab;
          p.classList.toggle('is-active', match);
          if (match) p.querySelectorAll('.reveal-card').forEach((c) => c.classList.add('is-visible'));
        });
      }));
    }

    // Reels Section
    const reelsRail = document.getElementById('home-reels-rail');
    if (reelsRail && data.reels.length) {
      reelsRail.innerHTML = UI().renderReelCards(data.reels);
      UI().bindReelCards(reelsRail);
      UI().observeReveals(reelsRail.parentElement);
    } else {
      document.getElementById('home-reels-section')?.remove();
    }

    // Flash Deals
    const dealsRail = document.getElementById('deals-rail');
    if (dealsRail) {
      dealsRail.innerHTML = data.flash_deals.map((d) => `<div class="deal-rail-item">${UI().renderDressCard(d)}</div>`).join('');
      UI().observeReveals(dealsRail);
      document.getElementById('deals-prev')?.addEventListener('click', () => dealsRail.scrollBy({ left: -310, behavior: 'smooth' }));
      document.getElementById('deals-next')?.addEventListener('click', () => dealsRail.scrollBy({ left: 310, behavior: 'smooth' }));
    }

    // Countdown
    let rem = 7 * 3600 + 42 * 60 + 18;
    setInterval(() => {
      rem = rem > 0 ? rem - 1 : 8 * 3600;
      const h = document.getElementById('cd-hours');
      const m = document.getElementById('cd-mins');
      const s = document.getElementById('cd-secs');
      if (h) h.textContent = String(Math.floor(rem / 3600)).padStart(2, '0');
      if (m) m.textContent = String(Math.floor((rem % 3600) / 60)).padStart(2, '0');
      if (s) s.textContent = String(rem % 60).padStart(2, '0');
    }, 1000);

    // Collections
    const colMosaic = document.getElementById('home-collections-mosaic');
    if (colMosaic) {
      colMosaic.innerHTML = data.collections.map((c, idx) => `
        <a href="shop.html?collection=${escapeHtml(c.slug)}" class="collection-card ${idx === 0 ? 'collection-card-wide' : ''}">
          ${c.banner_image ? `<img src="${escapeHtml(c.banner_image)}" alt="${escapeHtml(c.name)}" loading="lazy" />` : ''}
          <div class="collection-overlay">
            <span class="collection-badge">${escapeHtml(c.accent_badge)}</span>
            <h3>${escapeHtml(c.name)}</h3><p>${escapeHtml(c.tagline)}</p>
            <span class="collection-cta">Explore Capsule →</span>
          </div>
        </a>
      `).join('');
      UI().observeReveals(colMosaic.parentElement);
    }

    // Count up metrics
    document.querySelectorAll('.count-up').forEach((el) => {
      const target = parseInt(el.dataset.target || '0', 10);
      el.textContent = target;
    });
  }

  async function initShopPage() {
    const form = document.getElementById('shop-filter-form');
    const gridWrap = document.getElementById('shop-grid-container');
    const countEl = document.getElementById('shop-total-count');

    const loadCatalog = async (queryString, buildFacets = false) => {
      gridWrap.style.opacity = '0.45';
      const data = await apiFetch(`/api/shop/${queryString ? '?' + queryString : ''}`);
      if (countEl) countEl.textContent = data.total_count;

      if (data.active_collection) {
        document.getElementById('shop-eyebrow').textContent = data.active_collection.accent_badge;
        document.getElementById('shop-heading').textContent = data.active_collection.name;
        document.getElementById('shop-sub').textContent = data.active_collection.description;
      }

      if (buildFacets) {
        const urlParams = new URLSearchParams(queryString);
        const selCats = urlParams.getAll('category');
        const selOccs = urlParams.getAll('occasion');
        const selFabs = urlParams.getAll('fabric');
        const selSizes = urlParams.getAll('size');
        const selCols = urlParams.getAll('color');

        document.getElementById('facet-categories').innerHTML = data.facets.categories.map((c) => `
          <label class="filter-checkbox"><input type="checkbox" name="category" value="${escapeHtml(c.slug)}" ${selCats.includes(c.slug) ? 'checked' : ''} /><span>${escapeHtml(c.name)}</span></label>
        `).join('');
        document.getElementById('facet-occasions').innerHTML = data.facets.occasions.map((o) => `
          <label class="filter-checkbox"><input type="checkbox" name="occasion" value="${escapeHtml(o)}" ${selOccs.includes(o) ? 'checked' : ''} /><span>${escapeHtml(o)}</span></label>
        `).join('');
        document.getElementById('facet-sizes').innerHTML = data.facets.sizes.map((s) => `
          <label class="size-filter-pill"><input type="checkbox" name="size" value="${escapeHtml(s)}" ${selSizes.includes(s) ? 'checked' : ''} /><span>${escapeHtml(s)}</span></label>
        `).join('');
        document.getElementById('facet-fabrics').innerHTML = data.facets.fabrics.map((f) => `
          <label class="filter-checkbox"><input type="checkbox" name="fabric" value="${escapeHtml(f)}" ${selFabs.includes(f) ? 'checked' : ''} /><span>${escapeHtml(f)}</span></label>
        `).join('');
        document.getElementById('facet-colors').innerHTML = data.facets.colors.map((c) => `
          <label class="filter-checkbox color-filter-row"><input type="checkbox" name="color" value="${escapeHtml(c.color_name)}" ${selCols.includes(c.color_name) ? 'checked' : ''} /><span class="color-dot" style="background:${escapeHtml(c.color_hex)}"></span><span>${escapeHtml(c.color_name)}</span></label>
        `).join('');

        if (urlParams.get('q')) document.getElementById('filter-q-hidden').value = urlParams.get('q');
        if (urlParams.get('collection')) document.getElementById('filter-col-hidden').value = urlParams.get('collection');
        if (urlParams.get('tag')) document.getElementById('filter-tag-hidden').value = urlParams.get('tag');
      }

      if (data.dresses.length) {
        gridWrap.innerHTML = `<div class="products-grid shop-products-grid">${data.dresses.map((d) => UI().renderDressCard(d)).join('')}</div>`;
      } else {
        gridWrap.innerHTML = `<div class="empty-catalog-state"><div class="empty-icon">✦</div><h3>No Dresses Match Those Filters</h3><p>Try clearing a filter to see more Zivaah styles.</p><a href="shop.html" class="btn-burgundy-pill">Reset Filters</a></div>`;
      }
      gridWrap.style.opacity = '1';
      UI().observeReveals(gridWrap);
    };

    const initialQs = window.location.search.replace(/^\?/, '');
    await loadCatalog(initialQs, true);

    document.querySelectorAll('.filter-group-toggle').forEach((btn) => {
      btn.addEventListener('click', () => {
        const g = btn.closest('.filter-group');
        g.classList.toggle('is-open');
        btn.querySelector('.chev').textContent = g.classList.contains('is-open') ? '−' : '+';
      });
    });

    const priceSlider = document.getElementById('max-price-slider');
    priceSlider?.addEventListener('input', () => {
      document.getElementById('max-price-readout').textContent = formatINR(priceSlider.value);
    });

    const triggerFilter = () => {
      const params = new URLSearchParams(new FormData(form));
      const qs = params.toString();
      window.history.replaceState({}, '', `shop.html?${qs}`);
      loadCatalog(qs, false);
    };

    form?.addEventListener('change', triggerFilter);
    [document.getElementById('desktop-sort-select'), document.getElementById('mobile-sort-select')].forEach((sel) => {
      sel?.addEventListener('change', () => {
        document.getElementById('filter-sort-hidden').value = sel.value;
        triggerFilter();
      });
    });
    document.getElementById('open-mobile-filters')?.addEventListener('click', () => {
      document.getElementById('filter-sidebar')?.classList.add('is-open');
      document.getElementById('drawer-backdrop')?.classList.add('is-open');
    });
    document.getElementById('close-mobile-filters')?.addEventListener('click', () => {
      document.getElementById('filter-sidebar')?.classList.remove('is-open');
      document.getElementById('drawer-backdrop')?.classList.remove('is-open');
    });
  }

  async function initDressPage() {
    const slug = new URLSearchParams(window.location.search).get('slug');
    if (!slug) { window.location.href = 'shop.html'; return; }
    const res = await apiFetch(`/api/dresses/${encodeURIComponent(slug)}/`);
    const d = res.dress;
    document.title = `${d.name} | Zivaah`;

    const thumbs = [d.primary_image];
    if (d.secondary_image) thumbs.push(d.secondary_image);
    (d.gallery_images || []).forEach((g) => { if (!thumbs.includes(g.url)) thumbs.push(g.url); });

    const root = document.getElementById('pdp-mount');
    root.innerHTML = `
      <div class="breadcrumbs pdp-breadcrumbs">
        <a href="index.html">Home</a><span>/</span>
        <a href="shop.html?category=${escapeHtml(d.category.slug)}">${escapeHtml(d.category.name)}</a><span>/</span>
        <span>${escapeHtml(d.name)}</span>
      </div>
      <div class="pdp-layout">
        <div class="pdp-gallery">
          <div class="pdp-thumbs">
            ${thumbs.map((url, idx) => `<button type="button" class="pdp-thumb ${idx === 0 ? 'is-active' : ''}" data-img="${escapeHtml(url)}"><img src="${escapeHtml(url)}" alt="" /></button>`).join('')}
            ${d.has_video ? `<button type="button" class="pdp-thumb pdp-video-thumb" data-video-src="${escapeHtml(d.video_src || '')}" data-embed-url="${escapeHtml(d.video_embed_url || '')}"><img src="${escapeHtml(d.primary_image)}" alt="video" /><span class="pdp-thumb-play">▶ Video</span></button>` : ''}
          </div>
          <div class="pdp-main-stage" id="pdp-zoom-stage">
            <img src="${escapeHtml(d.primary_image)}" alt="${escapeHtml(d.name)}" id="pdp-main-image" />
            <div id="pdp-video-stage" class="pdp-video-stage is-hidden"></div>
            ${d.discount_percent > 0 ? `<span class="badge-discount">${d.discount_percent}% OFF</span>` : ''}
            <span class="zoom-hint" id="pdp-zoom-hint">Hover to inspect fabric &amp; stitching</span>
          </div>
        </div>
        <div class="pdp-info">
          <div class="pdp-brand-row"><span class="eyebrow-burgundy">${escapeHtml(d.brand_line)}</span><span class="pdp-sku">SKU: ${escapeHtml(d.sku)}</span></div>
          <h1 class="pdp-title">${escapeHtml(d.name)}</h1>
          <p class="pdp-short">${escapeHtml(d.short_description)}</p>
          <div class="pdp-rating-bar">
            <span class="star-pill">★ ${d.rating}</span>
            <a href="#reviews-section">${d.review_count} Verified Reviews</a>
            ${d.collection ? `<a href="shop.html?collection=${escapeHtml(d.collection.slug)}" class="collection-pill">${escapeHtml(d.collection.name)}</a>` : ''}
          </div>
          <div class="pdp-price-card">
            <div class="pdp-price-main">
              <span class="pdp-price">${formatINR(d.price)}</span>
              ${d.mrp > d.price ? `<span class="pdp-mrp">MRP ${formatINR(d.mrp)}</span><span class="pdp-disc">${d.discount_percent}% OFF</span>` : ''}
            </div>
            <span class="tax-note">Inclusive of all taxes &bull; Extra 15% off with code <strong>ZIVAAH15</strong></span>
          </div>
          <div class="pdp-color-row"><span>Shade:</span><span class="color-swatch-pill"><i class="color-dot" style="background:${escapeHtml(d.color_hex)}"></i> ${escapeHtml(d.color_name)}</span></div>
          <div class="pdp-size-section">
            <div class="pdp-size-header"><span>Select Size</span><button type="button" id="open-size-guide" class="size-guide-trigger">Size &amp; Fit Guide</button></div>
            <div class="pdp-size-pills" id="pdp-size-pills">
              ${(d.variants || []).map((v) => `<button type="button" class="size-pill ${v.size === 'M' ? 'is-selected' : ''}" data-size="${escapeHtml(v.size)}" data-stock="${v.stock}" ${v.stock === 0 ? 'disabled' : ''}>${escapeHtml(v.size)}</button>`).join('')}
            </div>
            <span id="pdp-stock-note" class="stock-note">In stock &bull; Dispatches within 24 hours</span>
          </div>
          <div class="pdp-cta-row">
            <button type="button" id="pdp-add-to-bag" class="btn-burgundy-pill btn-lg" data-dress-id="${d.id}">Add to Shopping Bag</button>
            <button type="button" class="btn-outline-velvet wishlist-btn ${window.ZivaahStoreState.wishlistIds.has(d.id) ? 'is-active' : ''}" data-dress-id="${d.id}">♥ Wishlist</button>
          </div>
          <div class="pincode-box">
            <label for="pincode-input">Check Express Delivery Timeline</label>
            <div class="pincode-row"><input type="text" id="pincode-input" maxlength="6" placeholder="Enter 6-digit pincode (e.g. 400001)" /><button type="button" id="check-pincode-btn">Check</button></div>
            <p id="pincode-result" class="pincode-result"></p>
          </div>
          <div class="pdp-accordions">
            <div class="pdp-acc-item is-open">
              <button type="button" class="pdp-acc-trigger"><span>Silhouette &amp; Craftsmanship</span><span>−</span></button>
              <div class="pdp-acc-body"><p>${escapeHtml(d.description)}</p><ul class="specs-list"><li><strong>Fabric:</strong> ${escapeHtml(d.fabric)}</li><li><strong>Occasion:</strong> ${escapeHtml(d.occasion)}</li><li><strong>Fit:</strong> ${escapeHtml(d.fit_type)}</li><li><strong>Neckline:</strong> ${escapeHtml(d.neckline)}</li></ul></div>
            </div>
            <div class="pdp-acc-item">
              <button type="button" class="pdp-acc-trigger"><span>Garment Care &amp; Wash</span><span>+</span></button>
              <div class="pdp-acc-body"><p>${escapeHtml(d.care_instructions)}</p></div>
            </div>
          </div>
        </div>
      </div>

      <div class="reviews-section" id="reviews-section">
        <div class="reviews-header"><div><span class="eyebrow-burgundy">CLIENT CHRONICLES</span><h2>Reviews (<span id="rev-count">${d.reviews.length}</span>)</h2></div><div class="rating-summary-pill">★ ${d.rating} / 5.0</div></div>
        <div class="reviews-layout">
          <div class="reviews-list" id="pdp-reviews-list">
            ${d.reviews.map((r) => `<article class="review-card"><div class="review-top"><div class="review-stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</div><span class="verified-badge">✓ Verified Zivaah Patron</span></div><h4>${escapeHtml(r.title)}</h4><p>${escapeHtml(r.comment)}</p><span class="review-author">${escapeHtml(r.reviewer_name)} &bull; ${escapeHtml(r.created_at)}</span></article>`).join('')}
          </div>
          <form id="pdp-review-form" class="review-form-card">
            <h4>Share Your Experience</h4>
            <input type="text" name="reviewer_name" placeholder="Your Name" required />
            <select name="rating"><option value="5">★★★★★ — Exceptional (5/5)</option><option value="4">★★★★☆ — Loved It (4/5)</option><option value="3">★★★☆☆ — Good (3/5)</option></select>
            <input type="text" name="title" placeholder="Headline" required />
            <textarea name="comment" rows="3" placeholder="Tell us about fabric and fit..." required></textarea>
            <button type="submit" class="btn-burgundy-pill">Publish Review</button>
          </form>
        </div>
      </div>

      <div class="related-section">
        <div class="section-header"><div><span class="eyebrow-burgundy">COMPLETE THE WARDROBE</span><h2 class="section-title">Similar Work &amp; Casual Styles</h2></div></div>
        <div class="products-grid" id="pdp-related-grid">
          ${res.related_dresses.map((rd) => UI().renderDressCard(rd)).join('')}
        </div>
      </div>
    `;
    UI().observeReveals(root);

    // Thumb & Video switcher + Zoom
    const mainImg = document.getElementById('pdp-main-image');
    const zoomStage = document.getElementById('pdp-zoom-stage');
    const vidStage = document.getElementById('pdp-video-stage');
    const zoomHint = document.getElementById('pdp-zoom-hint');

    root.querySelectorAll('.pdp-thumb').forEach((t) => t.addEventListener('click', () => {
      root.querySelectorAll('.pdp-thumb').forEach((x) => x.classList.remove('is-active'));
      t.classList.add('is-active');
      if (t.classList.contains('pdp-video-thumb')) {
        if (t.dataset.videoSrc) vidStage.innerHTML = `<video src="${escapeHtml(t.dataset.videoSrc)}" controls autoplay loop muted playsinline></video>`;
        else if (t.dataset.embedUrl) vidStage.innerHTML = `<iframe src="${escapeHtml(t.dataset.embedUrl)}" allowfullscreen></iframe>`;
        vidStage.classList.remove('is-hidden');
        zoomHint?.classList.add('is-hidden');
      } else {
        vidStage.innerHTML = '';
        vidStage.classList.add('is-hidden');
        zoomHint?.classList.remove('is-hidden');
        if (t.dataset.img) mainImg.src = t.dataset.img;
      }
    }));

    zoomStage.addEventListener('mousemove', (e) => {
      if (!vidStage.classList.contains('is-hidden')) return;
      const r = zoomStage.getBoundingClientRect();
      mainImg.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
      mainImg.style.transform = 'scale(1.65)';
    });
    zoomStage.addEventListener('mouseleave', () => { mainImg.style.transform = 'scale(1)'; });

    const pillEls = root.querySelectorAll('#pdp-size-pills .size-pill');
    pillEls.forEach((p) => p.addEventListener('click', () => {
      pillEls.forEach((x) => x.classList.remove('is-selected'));
      p.classList.add('is-selected');
    }));
    document.getElementById('pdp-add-to-bag')?.addEventListener('click', () => {
      const size = root.querySelector('#pdp-size-pills .size-pill.is-selected')?.dataset.size || 'M';
      UI().addToBag(d.id, size, 1);
    });
    document.getElementById('check-pincode-btn')?.addEventListener('click', () => {
      const pin = document.getElementById('pincode-input').value.trim();
      document.getElementById('pincode-result').textContent = /^\d{6}$/.test(pin)
        ? `✓ Express delivery available to ${pin} — 2–4 business days.`
        : 'Enter a valid 6-digit Indian pincode.';
    });
    root.querySelectorAll('.pdp-acc-trigger').forEach((tr) => tr.addEventListener('click', () => {
      const item = tr.closest('.pdp-acc-item');
      item.classList.toggle('is-open');
      tr.querySelector('span:last-child').textContent = item.classList.contains('is-open') ? '−' : '+';
    }));
    const sg = document.getElementById('size-guide-modal');
    document.getElementById('open-size-guide')?.addEventListener('click', () => sg?.classList.add('is-open'));
    document.getElementById('close-size-guide')?.addEventListener('click', () => sg?.classList.remove('is-open'));
    document.getElementById('size-guide-backdrop')?.addEventListener('click', () => sg?.classList.remove('is-open'));

    document.getElementById('pdp-review-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const resRev = await apiFetch(`/api/dresses/${encodeURIComponent(slug)}/review/`, {
        method: 'POST',
        body: JSON.stringify(Object.fromEntries(fd)),
      });
      const r = resRev.review;
      const listEl = document.getElementById('pdp-reviews-list');
      listEl.insertAdjacentHTML('afterbegin', `<article class="review-card"><div class="review-top"><div class="review-stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</div><span class="verified-badge">✓ Verified Zivaah Patron</span></div><h4>${escapeHtml(r.title)}</h4><p>${escapeHtml(r.comment)}</p><span class="review-author">${escapeHtml(r.reviewer_name)} &bull; ${escapeHtml(r.created_at)}</span></article>`);
      document.getElementById('rev-count').textContent = resRev.review_count;
      e.currentTarget.reset();
      UI().showToast('Thank you! Your review has been published.');
    });
  }

  async function initReelsPage() {
    const cat = new URLSearchParams(window.location.search).get('category') || '';
    const res = await apiFetch(`/api/reels/${cat ? `?category=${encodeURIComponent(cat)}` : ''}`);
    document.getElementById('reels-count-val').textContent = res.reels.length;
    document.getElementById('reels-filter-bar').innerHTML =
      `<a href="reels.html" class="reel-cat-pill ${!cat ? 'is-active' : ''}">All Reels</a>` +
      res.categories.map((c) => `<a href="reels.html?category=${escapeHtml(c.slug)}" class="reel-cat-pill ${cat === c.slug ? 'is-active' : ''}">${escapeHtml(c.name)}</a>`).join('');
    const grid = document.getElementById('reels-page-grid');
    if (res.reels.length) {
      grid.innerHTML = UI().renderReelCards(res.reels);
      UI().bindReelCards(grid);
    } else {
      grid.innerHTML = '<div class="empty-catalog-state"><h3>No Reels Found</h3><a href="reels.html" class="btn-burgundy-pill">Show All Reels</a></div>';
    }
  }

  async function initBagPage() {
    const renderFullBag = (bag, recommended = []) => {
      const mount = document.getElementById('bag-page-mount');
      if (!bag.items.length) {
        mount.innerHTML = `<div class="empty-catalog-state"><h3>Your Shopping Bag is Empty</h3><p>Explore our tailored workwear and casual dresses.</p><a href="shop.html" class="btn-burgundy-pill">Discover Dresses</a></div>`;
      } else {
        mount.innerHTML = `
          <div class="bag-page-grid">
            <div class="bag-items-column">
              ${bag.items.map((it) => `
                <div class="bag-row-card">
                  <a href="${escapeHtml(it.url)}" class="bag-row-img"><img src="${escapeHtml(it.image)}" alt="" /></a>
                  <div class="bag-row-info">
                    <span class="dress-brand">${escapeHtml(it.brand_line)}</span>
                    <h3><a href="${escapeHtml(it.url)}">${escapeHtml(it.dress_name)}</a></h3>
                    <p class="muted">${escapeHtml(it.color_name)} &bull; Size <strong>${escapeHtml(it.size)}</strong></p>
                    <div class="bag-row-actions">
                      <div class="qty-stepper">
                        <button type="button" class="qty-btn page-qty-btn" data-item-id="${it.id}" data-action="dec">−</button>
                        <span class="qty-val">${it.quantity}</span>
                        <button type="button" class="qty-btn page-qty-btn" data-item-id="${it.id}" data-action="inc">+</button>
                      </div>
                      <button type="button" class="remove-link page-qty-btn" data-item-id="${it.id}" data-action="remove">Remove</button>
                    </div>
                  </div>
                  <div class="bag-row-price"><strong>${formatINR(it.line_total)}</strong></div>
                </div>
              `).join('')}
            </div>
            <aside class="bag-summary-card">
              <h3>Order Summary</h3>
              <form id="page-promo-form" class="drawer-promo-form">
                <input type="text" id="page-promo-input" value="${escapeHtml(bag.promo_code)}" placeholder="Enter code: ZIVAAH15 or WORKWEAR20" />
                <button type="submit">Apply</button>
              </form>
              <div class="summary-lines">
                <div><span>Subtotal</span><span>${formatINR(bag.subtotal)}</span></div>
                ${bag.discount_amount > 0 ? `<div class="discount-row"><span>Promo (${escapeHtml(bag.promo_code)})</span><span>−${formatINR(bag.discount_amount)}</span></div>` : ''}
                <div><span>Express Shipping</span><span>${bag.shipping_fee === 0 ? 'FREE' : formatINR(bag.shipping_fee)}</span></div>
                <div class="summary-grand"><span>Total Payable</span><span>${formatINR(bag.total)}</span></div>
              </div>
              ${window.ZivaahStoreState.user
                ? '<a href="checkout.html" class="btn-gold-shimmer btn-full">Proceed to Express Checkout</a>'
                : '<a href="login.html?next=checkout.html&amp;reason=checkout" class="btn-gold-shimmer btn-full">Sign In &amp; Checkout</a>'}
              <a href="shop.html" class="btn-outline-velvet btn-full">Continue Browsing</a>
            </aside>
          </div>
        `;
        document.getElementById('page-promo-form')?.addEventListener('submit', (e) => {
          e.preventDefault();
          UI().applyPromo(document.getElementById('page-promo-input').value);
        });
      }
      if (recommended.length) {
        const rec = document.getElementById('bag-recommended-grid');
        if (rec) { rec.innerHTML = recommended.map((d) => UI().renderDressCard(d)).join(''); UI().observeReveals(rec); }
      }
    };

    const data = await apiFetch('/api/bag/');
    renderFullBag(data.bag, data.recommended);
    window.ZivaahOnBagUpdated = (newBag) => renderFullBag(newBag, []);
  }

  async function initWishlistPage() {
    if (!window.ZivaahStoreState.user) {
      UI().redirectToLogin('wishlist', 'wishlist.html');
      return;
    }
    try {
      const data = await apiFetch('/api/wishlist/');
      document.getElementById('wishlist-count-heading').textContent = data.count;
      const mount = document.getElementById('wishlist-grid-mount');
      if (data.dresses.length) {
        mount.innerHTML = `<div class="products-grid">${data.dresses.map((d) => UI().renderDressCard(d)).join('')}</div>`;
        UI().observeReveals(mount);
      } else {
        mount.innerHTML = `<div class="empty-catalog-state"><div class="empty-icon">♡</div><h3>No Saved Dresses Yet</h3><p>Tap the heart icon on any dress to save it here.</p><a href="shop.html" class="btn-burgundy-pill">Browse Dresses</a></div>`;
      }
    } catch (e) {
      if (e.status === 401) {
        setToken('');
        UI().redirectToLogin('wishlist', 'wishlist.html');
      } else {
        UI().showToast(e.message);
      }
    }
  }

  async function initCheckoutPage() {
    if (!window.ZivaahStoreState.user) {
      UI().redirectToLogin('checkout', 'checkout.html');
      return;
    }
    let data;
    try {
      data = await apiFetch('/api/checkout/summary/');
    } catch (e) {
      if (e.status === 401) {
        setToken('');
        UI().redirectToLogin('checkout', 'checkout.html');
      } else {
        UI().showToast(e.message);
      }
      return;
    }
    if (data.bag.item_count === 0) { window.location.href = 'shop.html'; return; }

    const form = document.getElementById('checkout-form');
    const ini = data.initial || {};
    ['full_name', 'email', 'phone', 'address_line', 'city', 'state', 'pincode'].forEach((k) => {
      if (ini[k] && form.elements[k]) form.elements[k].value = ini[k];
    });

    document.getElementById('checkout-summary-mount').innerHTML = `
      <h3>Order Summary (${data.bag.item_count} Items)</h3>
      <div class="checkout-mini-list">
        ${data.bag.items.map((it) => `<div class="checkout-mini-item"><img src="${escapeHtml(it.image)}" alt="" /><div><strong>${escapeHtml(it.dress_name)}</strong><span>Size ${escapeHtml(it.size)} &times; ${it.quantity}</span></div><span>${formatINR(it.line_total)}</span></div>`).join('')}
      </div>
      <div class="summary-lines">
        <div><span>Subtotal</span><span>${formatINR(data.bag.subtotal)}</span></div>
        ${data.bag.discount_amount > 0 ? `<div class="discount-row"><span>Promo (${escapeHtml(data.bag.promo_code)})</span><span>−${formatINR(data.bag.discount_amount)}</span></div>` : ''}
        <div><span>Express Shipping</span><span>${data.bag.shipping_fee === 0 ? 'FREE' : formatINR(data.bag.shipping_fee)}</span></div>
        <div class="summary-grand"><span>Total Amount</span><span>${formatINR(data.bag.total)}</span></div>
      </div>
      <button type="submit" class="btn-gold-shimmer btn-full">Confirm &amp; Place Order</button>
    `;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('checkout-error');
      errBox.style.display = 'none';
      try {
        const payload = Object.fromEntries(new FormData(form));
        const res = await apiFetch('/api/checkout/', { method: 'POST', body: JSON.stringify(payload) });
        window.location.href = `order-success.html?order=${encodeURIComponent(res.order_number)}`;
      } catch (err) {
        errBox.textContent = err.message;
        errBox.style.display = 'block';
      }
    });
  }

  async function initOrderSuccessPage() {
    const orderNo = new URLSearchParams(window.location.search).get('order');
    if (!orderNo) { window.location.href = 'index.html'; return; }
    const res = await apiFetch(`/api/orders/${encodeURIComponent(orderNo)}/`);
    const o = res.order;
    document.getElementById('os-order-number').textContent = o.order_number;
    document.getElementById('os-email').textContent = o.email;
    document.getElementById('os-city').textContent = o.city;
    document.getElementById('os-items').innerHTML =
      o.items.map((it) => `<div class="order-item-line"><span>${escapeHtml(it.dress_name)} (Size ${escapeHtml(it.size)} &times; ${it.quantity})</span><strong>${formatINR(it.line_total)}</strong></div>`).join('') +
      `<div class="order-item-line order-total-line"><span>Total Paid (${escapeHtml(o.payment_label)})</span><strong>${formatINR(o.total_amount)}</strong></div>`;
    document.getElementById('os-pdf-btn').href = invoiceUrl(o.order_number, true);
  }

  function initAuthPages(mode) {
    const params = new URLSearchParams(window.location.search);
    const rawNext = params.get('next') || 'my-orders.html';
    const nextUrl = /^([a-z]+:|\/\/)/i.test(rawNext) ? 'my-orders.html' : rawNext;
    const reason = params.get('reason') || '';

    if (window.ZivaahStoreState.user) { window.location.href = nextUrl; return; }
    // Pre-wake backend if cold while user enters details
    fetch(`${window.ZivaahAPI.API_BASE}/health/`, { mode: 'cors' }).catch(() => {});

    const notice = document.getElementById('auth-notice');
    if (notice && reason) {
      notice.textContent = reason === 'wishlist'
        ? 'Sign in or create a free account to save dresses to your personal Wishlist.'
        : 'Sign in or create an account to complete checkout — items in your bag are preserved!';
      notice.style.display = 'block';
    }
    const switchLink = document.querySelector('.auth-switch a');
    if (switchLink) {
      const targetPage = mode === 'login' ? 'register.html' : 'login.html';
      const qs = new URLSearchParams();
      if (params.get('next')) qs.set('next', nextUrl);
      if (reason) qs.set('reason', reason);
      const qStr = qs.toString();
      switchLink.href = qStr ? `${targetPage}?${qStr}` : targetPage;
    }

    const form = document.getElementById('auth-form');
    const errBox = document.getElementById('auth-error');
    const submitBtn = form?.querySelector('button[type="submit"]');
    const defaultBtnText = submitBtn ? submitBtn.textContent : 'Continue';

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (submitBtn?.disabled) return;
      errBox.style.display = 'none';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = mode === 'login' ? 'Signing In...' : 'Creating Account...';
      }
      const slowHintTimer = setTimeout(() => {
        if (submitBtn && submitBtn.disabled) {
          submitBtn.textContent = 'Connecting to Zivaah server...';
        }
      }, 3500);
      try {
        const payload = Object.fromEntries(new FormData(form));
        if (mode === 'register') {
          payload.offers_opt_in = Boolean(form.elements.offers_opt_in?.checked);
        }
        const endpoint = mode === 'login' ? '/api/auth/login/' : '/api/auth/register/';
        const res = await apiFetch(endpoint, { method: 'POST', body: JSON.stringify(payload) });
        clearTimeout(slowHintTimer);
        setToken(res.token);
        window.location.href = nextUrl;
      } catch (err) {
        clearTimeout(slowHintTimer);
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = defaultBtnText;
        }
        errBox.textContent = err.message;
        errBox.style.display = 'block';
      }
    });
  }

  async function initMyOrdersPage() {
    try {
      const res = await apiFetch('/api/account/orders/');
      document.getElementById('mo-user-name').textContent = res.user.full_name.toUpperCase();
      document.getElementById('mo-count').textContent = res.orders.length;

      document.getElementById('mo-logout-btn')?.addEventListener('click', async () => {
        await apiFetch('/api/auth/logout/', { method: 'POST' }).catch(() => {});
        setToken('');
        window.location.href = 'index.html';
      });

      const prefsMount = document.getElementById('mo-prefs-mount');
      if (prefsMount) {
        prefsMount.innerHTML = `
          <form id="mo-prefs-form" class="mo-prefs-card">
            <div class="mo-prefs-copy">
              <span class="eyebrow-burgundy">OFFER ALERTS &amp; VIP DROPS</span>
              <h3>WhatsApp &amp; Email Privileges</h3>
              <p class="muted">Receive early flash deals, festive drops, and promo codes like <strong>ZIVAAH15</strong> &amp; <strong>WORKWEAR20</strong>.</p>
            </div>
            <div class="mo-prefs-controls">
              <div class="field-group">
                <label>WhatsApp / Mobile Number</label>
                <input type="tel" name="phone" value="${escapeHtml(res.user.phone || '')}" placeholder="+91 98765 43210" />
              </div>
              <label class="auth-optin-row">
                <input type="checkbox" name="offers_opt_in" ${res.user.offers_opt_in ? 'checked' : ''} />
                <span>Send offers via WhatsApp &amp; Email</span>
              </label>
              <button type="submit" class="btn-burgundy-pill m-btn-sm">Save Alert Settings</button>
            </div>
          </form>
        `;
        document.getElementById('mo-prefs-form')?.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const pf = ev.currentTarget;
          try {
            const upd = await apiFetch('/api/account/preferences/', {
              method: 'POST',
              body: JSON.stringify({
                phone: pf.elements.phone.value,
                offers_opt_in: pf.elements.offers_opt_in.checked,
              }),
            });
            UI().showToast(upd.message);
          } catch (err) {
            UI().showToast(err.message);
          }
        });
      }

      const mount = document.getElementById('mo-orders-mount');
      if (!res.orders.length) {
        mount.innerHTML = `<div class="empty-catalog-state"><div class="empty-icon">✦</div><h3>No Orders Placed Yet</h3><p>Place an order to track delivery steps and download PDF invoices here.</p><a href="shop.html" class="btn-burgundy-pill">Browse Workwear &amp; Casuals</a></div>`;
        return;
      }

      mount.innerHTML = `<div class="my-orders-list">${res.orders.map((o) => {
        const packed = ['PACKED', 'SHIPPED', 'DELIVERED'].includes(o.status);
        const shipped = ['SHIPPED', 'DELIVERED'].includes(o.status);
        const deliv = o.status === 'DELIVERED';
        return `
          <article class="my-order-card reveal is-visible">
            <div class="my-order-top">
              <div><span class="eyebrow-burgundy">ORDER #${escapeHtml(o.order_number)}</span><p class="muted" style="margin:0;font-size:0.84rem;">Placed on ${escapeHtml(o.created_at)} &bull; ${escapeHtml(o.payment_label)} &bull; ${escapeHtml(o.city)}</p></div>
              <div class="my-order-top-right"><span class="order-status-pill status-${escapeHtml(o.status.toLowerCase())}">${escapeHtml(o.status)}</span><strong class="my-order-total">${formatINR(o.total_amount)}</strong></div>
            </div>
            ${o.status !== 'CANCELLED' ? `
              <div class="order-tracker">
                <div class="tracker-step is-done"><span>✓</span><small>Confirmed</small></div>
                <div class="tracker-line ${packed ? 'is-done' : ''}"></div>
                <div class="tracker-step ${packed ? 'is-done' : ''}"><span>${packed ? '✓' : '2'}</span><small>Packed</small></div>
                <div class="tracker-line ${shipped ? 'is-done' : ''}"></div>
                <div class="tracker-step ${shipped ? 'is-done' : ''}"><span>${shipped ? '✓' : '3'}</span><small>Shipped</small></div>
                <div class="tracker-line ${deliv ? 'is-done' : ''}"></div>
                <div class="tracker-step ${deliv ? 'is-done' : ''}"><span>${deliv ? '✓' : '4'}</span><small>Delivered</small></div>
              </div>
            ` : ''}
            <div class="my-order-items">
              ${o.items.map((it) => `<div class="my-order-item">${it.image ? `<img src="${escapeHtml(it.image)}" alt="" />` : ''}<div><strong>${escapeHtml(it.dress_name)}</strong><span>Size ${escapeHtml(it.size)} &times; ${it.quantity} &bull; ${formatINR(it.line_total)}</span></div></div>`).join('')}
            </div>
            <div class="my-order-footer">
              <span class="muted" style="font-size:0.82rem;">Ship to: ${escapeHtml(o.address_line)}, ${escapeHtml(o.city)} - ${escapeHtml(o.pincode)}</span>
              <div class="my-order-btns">
                <a href="${escapeHtml(invoiceUrl(o.order_number, false))}" target="_blank" class="btn-outline-velvet m-btn-sm">View Invoice</a>
                <a href="${escapeHtml(invoiceUrl(o.order_number, true))}" class="btn-gold-shimmer m-btn-sm">⬇ Download PDF Invoice</a>
              </div>
            </div>
          </article>
        `;
      }).join('')}</div>`;
    } catch (e) {
      if (e.status === 401) window.location.href = 'login.html?next=my-orders.html';
    }
  }

  async function initAtelierPage() {
    const res = await apiFetch('/api/atelier/');
    const mosaic = document.getElementById('atelier-collections-mosaic');
    if (mosaic) {
      mosaic.innerHTML = res.collections.map((c, i) => `
        <a href="shop.html?collection=${escapeHtml(c.slug)}" class="collection-card ${i === 0 ? 'collection-card-wide' : ''}">
          ${c.banner_image ? `<img src="${escapeHtml(c.banner_image)}" alt="${escapeHtml(c.name)}" />` : ''}
          <div class="collection-overlay"><span class="collection-badge">${escapeHtml(c.accent_badge)}</span><h3>${escapeHtml(c.name)}</h3><p>${escapeHtml(c.description)}</p><span class="collection-cta">Shop Collection →</span></div>
        </a>
      `).join('');
      UI().observeReveals(mosaic);
    }
  }

  window.ZivaahInitPage = () => {
    const page = document.body.dataset.page;
    if (page === 'home') initHomePage();
    else if (page === 'shop') initShopPage();
    else if (page === 'dress') initDressPage();
    else if (page === 'reels') initReelsPage();
    else if (page === 'bag') initBagPage();
    else if (page === 'wishlist') initWishlistPage();
    else if (page === 'checkout') initCheckoutPage();
    else if (page === 'order-success') initOrderSuccessPage();
    else if (page === 'login') initAuthPages('login');
    else if (page === 'register') initAuthPages('register');
    else if (page === 'my-orders') initMyOrdersPage();
    else if (page === 'atelier') initAtelierPage();
  };
})();

