/* ==========================================================================
   ZIVAAH — Interactive Storefront & Animation Controller
   ========================================================================== */

(() => {
  'use strict';

  const csrfToken = window.ZIVAAH_CSRF || '';

  // 1. Preloader Curtain Reveal (once per session so navigation stays snappy)
  const preloader = document.getElementById('zivaah-preloader');
  if (preloader) {
    if (sessionStorage.getItem('zivaah_intro_seen')) {
      preloader.classList.add('is-hidden');
    } else {
      sessionStorage.setItem('zivaah_intro_seen', '1');
      setTimeout(() => {
        preloader.classList.add('is-opening');
        setTimeout(() => preloader.classList.add('is-hidden'), 850);
      }, 900);
    }
  }

  // 2. Subtle Desktop Gold Cursor Halo
  const halo = document.getElementById('cursor-halo');
  if (halo && window.matchMedia('(hover: hover)').matches) {
    let haloVisible = false;
    document.addEventListener('mousemove', (e) => {
      if (!haloVisible) {
        halo.style.opacity = '1';
        haloVisible = true;
      }
      halo.style.left = `${e.clientX}px`;
      halo.style.top = `${e.clientY}px`;
    });
    document.addEventListener('mouseleave', () => {
      halo.style.opacity = '0';
      haloVisible = false;
    });
  }

  // 3. Sticky Header Shadow on Scroll
  const header = document.getElementById('main-header');
  if (header) {
    const onScroll = () => {
      header.classList.toggle('is-scrolled', window.scrollY > 36);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // 4. Toast Notification Helper
  const toastContainer = document.getElementById('toast-container');
  function showToast(msg) {
    if (!toastContainer || !msg) return;
    const el = document.createElement('div');
    el.className = 'zivaah-toast';
    el.textContent = msg;
    toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      setTimeout(() => el.remove(), 300);
    }, 3200);
  }

  // 5. Scroll Reveal Observer + Stagger Delays
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          if (entry.target.classList.contains('reveal-stagger')) {
            Array.from(entry.target.children).forEach((child, idx) => {
              child.style.transitionDelay = `${idx * 75}ms`;
            });
          }
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );

  function observeReveals(root = document) {
    root.querySelectorAll('.reveal, .reveal-stagger, .reveal-card').forEach((el) => {
      revealObserver.observe(el);
    });
  }
  observeReveals();

  // Count-Up Atelier Metrics
  const countObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const target = parseInt(el.dataset.target || '0', 10);
        let current = 0;
        const step = Math.max(1, Math.ceil(target / 32));
        const timer = setInterval(() => {
          current += step;
          if (current >= target) {
            el.textContent = target;
            clearInterval(timer);
          } else {
            el.textContent = current;
          }
        }, 28);
        countObserver.unobserve(el);
      });
    },
    { threshold: 0.4 }
  );
  document.querySelectorAll('.count-up').forEach((el) => countObserver.observe(el));

  // 6. Hero Carousel Slider
  const heroCarousel = document.getElementById('hero-carousel');
  if (heroCarousel) {
    const slides = Array.from(heroCarousel.querySelectorAll('.hero-slide'));
    const dots = Array.from(heroCarousel.querySelectorAll('.hero-dot'));
    const prevBtn = heroCarousel.querySelector('.hero-prev');
    const nextBtn = heroCarousel.querySelector('.hero-next');
    let activeIdx = 0;
    let slideTimer = null;

    const goToSlide = (idx) => {
      if (slides.length === 0) return;
      activeIdx = (idx + slides.length) % slides.length;
      slides.forEach((s, i) => s.classList.toggle('is-active', i === activeIdx));
      dots.forEach((d, i) => {
        d.classList.remove('is-active');
        if (i === activeIdx) {
          void d.offsetWidth; // restart CSS progress animation
          d.classList.add('is-active');
        }
      });
    };

    const startAuto = () => {
      stopAuto();
      if (slides.length > 1) {
        slideTimer = setInterval(() => goToSlide(activeIdx + 1), 6000);
      }
    };
    const stopAuto = () => {
      if (slideTimer) clearInterval(slideTimer);
    };

    prevBtn?.addEventListener('click', () => {
      goToSlide(activeIdx - 1);
      startAuto();
    });
    nextBtn?.addEventListener('click', () => {
      goToSlide(activeIdx + 1);
      startAuto();
    });
    dots.forEach((dot) => {
      dot.addEventListener('click', () => {
        goToSlide(parseInt(dot.dataset.target || '0', 10));
        startAuto();
      });
    });

    heroCarousel.addEventListener('mouseenter', stopAuto);
    heroCarousel.addEventListener('mouseleave', startAuto);
    startAuto();
  }

  // 7. Showcase Tabs with Sliding Indicator
  const tabsWrap = document.getElementById('showcase-tabs');
  if (tabsWrap) {
    const tabBtns = Array.from(tabsWrap.querySelectorAll('.tab-btn'));
    const indicator = tabsWrap.querySelector('.tab-indicator');
    const panels = Array.from(document.querySelectorAll('.tab-panel'));

    const positionIndicator = (btn) => {
      if (!indicator || !btn) return;
      indicator.style.width = `${btn.offsetWidth}px`;
      indicator.style.transform = `translateX(${btn.offsetLeft}px)`;
    };

    const activeBtn = tabsWrap.querySelector('.tab-btn.is-active');
    if (activeBtn) {
      requestAnimationFrame(() => positionIndicator(activeBtn));
      window.addEventListener('resize', () => {
        const current = tabsWrap.querySelector('.tab-btn.is-active');
        if (current) positionIndicator(current);
      });
    }

    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        tabBtns.forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        positionIndicator(btn);

        const targetId = btn.dataset.tab;
        panels.forEach((p) => {
          const isMatch = p.id === targetId;
          p.classList.toggle('is-active', isMatch);
          if (isMatch) {
            p.querySelectorAll('.reveal-card').forEach((c) => c.classList.add('is-visible'));
          }
        });
      });
    });
  }

  // 8. Velvet Hour Countdown & Horizontal Rail Scroll
  const cdHours = document.getElementById('cd-hours');
  const cdMins = document.getElementById('cd-mins');
  const cdSecs = document.getElementById('cd-secs');
  if (cdHours && cdMins && cdSecs) {
    let remaining = 7 * 3600 + 42 * 60 + 18;
    setInterval(() => {
      remaining = remaining > 0 ? remaining - 1 : 8 * 3600;
      const h = Math.floor(remaining / 3600);
      const m = Math.floor((remaining % 3600) / 60);
      const s = remaining % 60;
      cdHours.textContent = String(h).padStart(2, '0');
      cdMins.textContent = String(m).padStart(2, '0');
      cdSecs.textContent = String(s).padStart(2, '0');
    }, 1000);
  }

  const dealsRail = document.getElementById('deals-rail');
  document.getElementById('deals-prev')?.addEventListener('click', () => {
    dealsRail?.scrollBy({ left: -310, behavior: 'smooth' });
  });
  document.getElementById('deals-next')?.addEventListener('click', () => {
    dealsRail?.scrollBy({ left: 310, behavior: 'smooth' });
  });

  // 9. Slide-Over Bag Drawer & Mobile Navigation Drawer
  const bagDrawer = document.getElementById('bag-drawer');
  const drawerBackdrop = document.getElementById('drawer-backdrop');
  const bagDrawerBody = document.getElementById('bag-drawer-body');
  const mobileNavDrawer = document.getElementById('mobile-nav-drawer');

  function openBagDrawer() {
    bagDrawer?.classList.add('is-open');
    drawerBackdrop?.classList.add('is-open');
  }

  function closeAllDrawers() {
    bagDrawer?.classList.remove('is-open');
    mobileNavDrawer?.classList.remove('is-open');
    document.getElementById('filter-sidebar')?.classList.remove('is-open');
    drawerBackdrop?.classList.remove('is-open');
  }

  document.getElementById('open-bag-drawer')?.addEventListener('click', openBagDrawer);
  document.getElementById('close-bag-drawer')?.addEventListener('click', closeAllDrawers);
  drawerBackdrop?.addEventListener('click', closeAllDrawers);

  document.getElementById('mobile-menu-toggle')?.addEventListener('click', () => {
    mobileNavDrawer?.classList.add('is-open');
    drawerBackdrop?.classList.add('is-open');
  });
  document.getElementById('close-mobile-nav')?.addEventListener('click', closeAllDrawers);

  function updateBagUI(data) {
    const headerCount = document.getElementById('header-bag-count');
    const drawerCount = document.getElementById('drawer-bag-count');
    [headerCount, drawerCount].forEach((badge) => {
      if (!badge) return;
      badge.textContent = data.item_count;
      badge.classList.toggle('is-zero', data.item_count === 0);
      badge.classList.remove('is-pop');
      void badge.offsetWidth;
      badge.classList.add('is-pop');
    });
    if (bagDrawerBody && data.drawer_html) {
      bagDrawerBody.innerHTML = data.drawer_html;
    }
  }

  async function addToBag(dressId, size = 'M', quantity = 1) {
    try {
      const res = await fetch('/api/bag/add/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': csrfToken,
        },
        body: JSON.stringify({ dress_id: dressId, size, quantity }),
      });
      const data = await res.json();
      if (data.ok) {
        updateBagUI(data);
        showToast(data.message);
        openBagDrawer();
      }
    } catch (err) {
      console.error(err);
    }
  }

  async function updateBagItem(itemId, action) {
    try {
      const res = await fetch('/api/bag/update/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': csrfToken,
        },
        body: JSON.stringify({ item_id: itemId, action }),
      });
      const data = await res.json();
      if (data.ok) {
        updateBagUI(data);
        if (window.location.pathname === '/bag/') {
          window.location.reload();
        }
      }
    } catch (err) {
      console.error(err);
    }
  }

  async function applyPromoCode(code) {
    try {
      const res = await fetch('/api/bag/promo/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': csrfToken,
        },
        body: JSON.stringify({ promo_code: code }),
      });
      const data = await res.json();
      updateBagUI(data);
      showToast(data.message);
      if (data.ok && window.location.pathname === '/bag/') {
        window.location.reload();
      }
    } catch (err) {
      console.error(err);
    }
  }

  // Event delegation for card buttons, drawer controls, and quick view
  document.addEventListener('click', async (e) => {
    const quickSizeBtn = e.target.closest('.quick-add-size-btn');
    if (quickSizeBtn) {
      e.preventDefault();
      addToBag(quickSizeBtn.dataset.dressId, quickSizeBtn.dataset.size, 1);
      return;
    }

    const drawerQtyBtn = e.target.closest('.qty-btn[data-item-id], .drawer-remove-btn[data-item-id], .page-qty-btn[data-item-id]');
    if (drawerQtyBtn) {
      updateBagItem(drawerQtyBtn.dataset.itemId, drawerQtyBtn.dataset.action);
      return;
    }

    const wishBtn = e.target.closest('.wishlist-btn');
    if (wishBtn) {
      e.preventDefault();
      const dressId = wishBtn.dataset.dressId;
      try {
        const res = await fetch('/api/wishlist/toggle/', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': csrfToken,
          },
          body: JSON.stringify({ dress_id: dressId }),
        });
        const data = await res.json();
        if (data.ok) {
          document.querySelectorAll(`.wishlist-btn[data-dress-id="${dressId}"]`).forEach((btn) => {
            btn.classList.toggle('is-active', data.wishlisted);
            const svg = btn.querySelector('svg');
            if (svg) svg.setAttribute('fill', data.wishlisted ? 'currentColor' : 'none');
          });
          const wBadge = document.getElementById('header-wishlist-count');
          if (wBadge) {
            wBadge.textContent = data.count;
            wBadge.classList.toggle('is-zero', data.count === 0);
          }
          showToast(data.message);
        }
      } catch (err) {
        console.error(err);
      }
      return;
    }

    const qvBtn = e.target.closest('.quick-view-btn');
    if (qvBtn) {
      e.preventDefault();
      openQuickView(qvBtn.dataset.slug);
    }
  });

  document.addEventListener('submit', (e) => {
    if (e.target.id === 'drawer-promo-form') {
      e.preventDefault();
      const input = document.getElementById('drawer-promo-input');
      applyPromoCode(input?.value || '');
    } else if (e.target.id === 'page-promo-form') {
      e.preventDefault();
      const input = document.getElementById('page-promo-input');
      applyPromoCode(input?.value || '');
    }
  });

  // 10. Quick View Modal
  const qvModal = document.getElementById('quick-view-modal');
  const qvContent = document.getElementById('quick-view-content');

  async function openQuickView(slug) {
    if (!qvModal || !qvContent) return;
    try {
      const res = await fetch(`/api/quick-view/${slug}/`);
      const data = await res.json();
      if (data.ok) {
        qvContent.innerHTML = data.html;
        qvModal.classList.add('is-open');

        const pills = qvContent.querySelectorAll('.size-pill');
        pills.forEach((pill) => {
          pill.addEventListener('click', () => {
            pills.forEach((p) => p.classList.remove('is-selected'));
            pill.classList.add('is-selected');
          });
        });

        qvContent.querySelector('#qv-add-to-bag')?.addEventListener('click', (btnEv) => {
          const selected = qvContent.querySelector('.size-pill.is-selected')?.dataset.size || 'M';
          qvModal.classList.remove('is-open');
          addToBag(btnEv.currentTarget.dataset.dressId, selected, 1);
        });
      }
    } catch (err) {
      console.error(err);
    }
  }

  document.getElementById('close-quick-view')?.addEventListener('click', () => qvModal?.classList.remove('is-open'));
  document.getElementById('quick-view-backdrop')?.addEventListener('click', () => qvModal?.classList.remove('is-open'));

  // 11. Live Search Autocomplete
  const searchInput = document.getElementById('live-search-input');
  const searchPanel = document.getElementById('search-suggest-panel');
  let searchDebounce = null;

  if (searchInput && searchPanel) {
    searchInput.addEventListener('input', () => {
      clearTimeout(searchDebounce);
      const q = searchInput.value.trim();
      if (q.length < 2) {
        searchPanel.classList.remove('is-open');
        searchPanel.innerHTML = '';
        return;
      }
      searchDebounce = setTimeout(async () => {
        try {
          const res = await fetch(`/api/search/?q=${encodeURIComponent(q)}`);
          const data = await res.json();
          if (!data.dresses.length && !data.categories.length) {
            searchPanel.innerHTML = '<div class="suggest-group-title">NO MATCHES FOUND</div>';
          } else {
            let html = '';
            if (data.categories.length) {
              html += '<div class="suggest-group-title">CATEGORIES</div>';
              data.categories.forEach((c) => {
                html += `<a href="${c.url}" class="suggest-item"><strong>${c.name}</strong></a>`;
              });
            }
            if (data.dresses.length) {
              html += '<div class="suggest-group-title">DRESSES</div>';
              data.dresses.forEach((d) => {
                html += `
                  <a href="${d.url}" class="suggest-item">
                    <img src="${d.image}" alt="${d.name}" />
                    <div>
                      <strong>${d.name}</strong>
                      <span>₹${Math.round(d.price).toLocaleString('en-IN')} ${d.discount ? `(${d.discount}% OFF)` : ''}</span>
                    </div>
                  </a>`;
              });
            }
            searchPanel.innerHTML = html;
          }
          searchPanel.classList.add('is-open');
        } catch (err) {
          console.error(err);
        }
      }, 220);
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('#search-wrapper')) {
        searchPanel.classList.remove('is-open');
      }
    });
  }

  // 12. Shop Page Live AJAX Filtering & Accordions
  const filterForm = document.getElementById('shop-filter-form');
  const shopGridContainer = document.getElementById('shop-grid-container');

  document.querySelectorAll('.filter-group-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const group = btn.closest('.filter-group');
      group.classList.toggle('is-open');
      const chev = btn.querySelector('.chev');
      if (chev) chev.textContent = group.classList.contains('is-open') ? '−' : '+';
    });
  });

  if (filterForm && shopGridContainer) {
    const priceSlider = document.getElementById('max-price-slider');
    const priceReadout = document.getElementById('max-price-readout');
    priceSlider?.addEventListener('input', () => {
      if (priceReadout) priceReadout.textContent = `₹${Number(priceSlider.value).toLocaleString('en-IN')}`;
    });

    const runFilterFetch = async () => {
      const params = new URLSearchParams(new FormData(filterForm));
      const url = `${window.location.pathname}?${params.toString()}`;
      window.history.replaceState({}, '', url);
      shopGridContainer.style.opacity = '0.45';
      try {
        const res = await fetch(url, { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
        const data = await res.json();
        if (data.ok) {
          shopGridContainer.innerHTML = data.grid_html;
          const cnt = document.getElementById('shop-total-count');
          if (cnt) cnt.textContent = data.total_count;
          observeReveals(shopGridContainer);
        }
      } catch (err) {
        console.error(err);
      } finally {
        shopGridContainer.style.opacity = '1';
      }
    };

    filterForm.addEventListener('change', runFilterFetch);

    const sortHidden = document.getElementById('filter-sort-hidden');
    [document.getElementById('desktop-sort-select'), document.getElementById('mobile-sort-select')].forEach((sel) => {
      sel?.addEventListener('change', () => {
        if (sortHidden) sortHidden.value = sel.value;
        runFilterFetch();
      });
    });

    document.getElementById('open-mobile-filters')?.addEventListener('click', () => {
      document.getElementById('filter-sidebar')?.classList.add('is-open');
      drawerBackdrop?.classList.add('is-open');
    });
    document.getElementById('close-mobile-filters')?.addEventListener('click', closeAllDrawers);
  }

  // 13. Product Detail Page (Gallery Zoom, Video Toggle, Size Select, Pincode, Accordions, Size Guide)
  const pdpMainImg = document.getElementById('pdp-main-image');
  const pdpZoomStage = document.getElementById('pdp-zoom-stage');
  const pdpVideoStage = document.getElementById('pdp-video-stage');
  const pdpZoomHint = document.getElementById('pdp-zoom-hint');

  if (pdpMainImg && pdpZoomStage) {
    document.querySelectorAll('.pdp-thumb').forEach((thumb) => {
      thumb.addEventListener('click', () => {
        document.querySelectorAll('.pdp-thumb').forEach((t) => t.classList.remove('is-active'));
        thumb.classList.add('is-active');

        if (thumb.classList.contains('pdp-video-thumb') && pdpVideoStage) {
          const src = thumb.dataset.videoSrc;
          const embed = thumb.dataset.embedUrl;
          if (src) {
            pdpVideoStage.innerHTML = `<video src="${src}" controls autoplay loop muted playsinline></video>`;
          } else if (embed) {
            pdpVideoStage.innerHTML = `<iframe src="${embed}" allowfullscreen></iframe>`;
          }
          pdpVideoStage.classList.remove('is-hidden');
          pdpZoomHint?.classList.add('is-hidden');
        } else {
          if (pdpVideoStage) {
            pdpVideoStage.innerHTML = '';
            pdpVideoStage.classList.add('is-hidden');
          }
          pdpZoomHint?.classList.remove('is-hidden');
          if (thumb.dataset.img) pdpMainImg.src = thumb.dataset.img;
        }
      });
    });

    pdpZoomStage.addEventListener('mousemove', (e) => {
      if (pdpVideoStage && !pdpVideoStage.classList.contains('is-hidden')) return;
      const rect = pdpZoomStage.getBoundingClientRect();
      const xPct = ((e.clientX - rect.left) / rect.width) * 100;
      const yPct = ((e.clientY - rect.top) / rect.height) * 100;
      pdpMainImg.style.transformOrigin = `${xPct}% ${yPct}%`;
      pdpMainImg.style.transform = 'scale(1.65)';
    });

    pdpZoomStage.addEventListener('mouseleave', () => {
      pdpMainImg.style.transform = 'scale(1)';
    });
  }

  const pdpSizePills = document.getElementById('pdp-size-pills');
  if (pdpSizePills) {
    const stockNote = document.getElementById('pdp-stock-note');
    pdpSizePills.querySelectorAll('.size-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        pdpSizePills.querySelectorAll('.size-pill').forEach((p) => p.classList.remove('is-selected'));
        pill.classList.add('is-selected');
        const stock = parseInt(pill.dataset.stock || '10', 10);
        if (stockNote) {
          stockNote.textContent = stock <= 3
            ? `Hurry! Only ${stock} piece(s) left in size ${pill.dataset.size}`
            : `In stock (${pill.dataset.size}) • Dispatches within 24 hours`;
        }
      });
    });
  }

  document.getElementById('pdp-add-to-bag')?.addEventListener('click', (e) => {
    const selected = document.querySelector('#pdp-size-pills .size-pill.is-selected')?.dataset.size || 'M';
    addToBag(e.currentTarget.dataset.dressId, selected, 1);
  });

  document.getElementById('check-pincode-btn')?.addEventListener('click', () => {
    const pin = document.getElementById('pincode-input')?.value.trim() || '';
    const out = document.getElementById('pincode-result');
    if (!out) return;
    if (/^\d{6}$/.test(pin)) {
      out.textContent = `✓ Express delivery available to ${pin} — Estimated arrival in 2–4 business days.`;
    } else {
      out.textContent = 'Please enter a valid 6-digit Indian pincode.';
    }
  });

  document.querySelectorAll('.pdp-acc-trigger').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const item = trigger.closest('.pdp-acc-item');
      item.classList.toggle('is-open');
      const icon = trigger.querySelector('span:last-child');
      if (icon) icon.textContent = item.classList.contains('is-open') ? '−' : '+';
    });
  });

  const sizeGuideModal = document.getElementById('size-guide-modal');
  document.getElementById('open-size-guide')?.addEventListener('click', () => sizeGuideModal?.classList.add('is-open'));
  document.getElementById('close-size-guide')?.addEventListener('click', () => sizeGuideModal?.classList.remove('is-open'));
  document.getElementById('size-guide-backdrop')?.addEventListener('click', () => sizeGuideModal?.classList.remove('is-open'));

  // 14. Newsletter Subscription AJAX
  document.getElementById('newsletter-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const emailInput = document.getElementById('newsletter-email');
    try {
      const res = await fetch('/api/newsletter/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': csrfToken,
        },
        body: JSON.stringify({ email: emailInput?.value || '' }),
      });
      const data = await res.json();
      showToast(data.message);
      if (data.ok && emailInput) emailInput.value = '';
    } catch (err) {
      console.error(err);
    }
  });

  // 15. Shoppable Style Reels & Video Shorts Player
  const reelCards = Array.from(document.querySelectorAll('.js-open-reel'));
  const reelModal = document.getElementById('reel-player-modal');
  const reelVideoWrap = document.getElementById('reel-video-container');
  const reelMuteBtn = document.getElementById('reel-mute-btn');
  let activeReelIdx = 0;
  let reelMuted = true;

  reelCards.forEach((card) => {
    const vid = card.querySelector('.reel-hover-video');
    if (vid) {
      card.addEventListener('mouseenter', () => vid.play().catch(() => {}));
      card.addEventListener('mouseleave', () => {
        vid.pause();
        vid.currentTime = 0;
      });
    }
    card.addEventListener('click', () => {
      openReelAt(parseInt(card.dataset.reelIndex || '0', 10));
    });
  });

  function openReelAt(idx) {
    if (!reelModal || !reelCards.length) return;
    activeReelIdx = (idx + reelCards.length) % reelCards.length;
    const card = reelCards[activeReelIdx];
    const d = card.dataset;

    document.getElementById('rm-title').textContent = d.title || '';
    document.getElementById('rm-caption').textContent = d.caption || '';
    document.getElementById('rm-views').textContent = `✦ ${d.views || '120'} views`;

    const shopCard = document.getElementById('rm-shop-card');
    if (d.dressId) {
      shopCard.classList.remove('is-hidden');
      document.getElementById('rm-dress-img').src = d.dressImg || '';
      document.getElementById('rm-dress-name').textContent = d.dressName || '';
      document.getElementById('rm-dress-price').textContent = d.dressPrice || '';
      document.getElementById('rm-dress-link').href = d.dressUrl || '#';
      document.getElementById('rm-add-bag-btn').dataset.dressId = d.dressId;
    } else {
      shopCard.classList.add('is-hidden');
    }

    if (d.videoSrc) {
      reelVideoWrap.innerHTML = `<video src="${d.videoSrc}" poster="${d.poster || ''}" autoplay loop ${reelMuted ? 'muted' : ''} playsinline></video>`;
      if (reelMuteBtn) reelMuteBtn.style.display = 'grid';
    } else if (d.embedUrl) {
      reelVideoWrap.innerHTML = `<iframe src="${d.embedUrl}" allowfullscreen></iframe>`;
      if (reelMuteBtn) reelMuteBtn.style.display = 'none';
    } else {
      reelVideoWrap.innerHTML = `<img src="${d.poster || ''}" alt="" style="width:100%;height:100%;object-fit:cover;" />`;
      if (reelMuteBtn) reelMuteBtn.style.display = 'none';
    }

    reelModal.classList.add('is-open');

    if (d.reelId) {
      fetch(`/api/reels/${d.reelId}/view/`, {
        method: 'POST',
        headers: { 'X-CSRFToken': csrfToken },
      }).catch(() => {});
    }
  }

  function closeReelModal() {
    if (!reelModal) return;
    reelModal.classList.remove('is-open');
    if (reelVideoWrap) reelVideoWrap.innerHTML = '';
  }

  document.getElementById('close-reel-modal')?.addEventListener('click', closeReelModal);
  document.getElementById('reel-modal-backdrop')?.addEventListener('click', closeReelModal);
  document.getElementById('reel-prev-btn')?.addEventListener('click', () => openReelAt(activeReelIdx - 1));
  document.getElementById('reel-next-btn')?.addEventListener('click', () => openReelAt(activeReelIdx + 1));

  reelMuteBtn?.addEventListener('click', () => {
    reelMuted = !reelMuted;
    reelMuteBtn.textContent = reelMuted ? '🔇' : '🔊';
    const v = reelVideoWrap?.querySelector('video');
    if (v) v.muted = reelMuted;
  });

  document.getElementById('rm-add-bag-btn')?.addEventListener('click', (e) => {
    const dressId = e.currentTarget.dataset.dressId;
    const size = document.getElementById('rm-size-select')?.value || 'M';
    closeReelModal();
    addToBag(dressId, size, 1);
  });

  document.addEventListener('keydown', (e) => {
    if (!reelModal?.classList.contains('is-open')) return;
    if (e.key === 'Escape') closeReelModal();
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') openReelAt(activeReelIdx + 1);
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') openReelAt(activeReelIdx - 1);
  });

  // 16. Zivaah Stylist & Concierge Chatbot Widget
  const chatLauncher = document.getElementById('zivaah-chat-launcher');
  const chatPanel = document.getElementById('zivaah-chat-panel');
  const closeChatBtn = document.getElementById('close-chat-panel');
  const chatForm = document.getElementById('chat-input-form');
  const chatInput = document.getElementById('chat-user-input');
  const chatMessages = document.getElementById('chat-messages');

  chatLauncher?.addEventListener('click', () => {
    chatPanel?.classList.toggle('is-open');
    if (chatPanel?.classList.contains('is-open')) {
      chatInput?.focus();
    }
  });

  closeChatBtn?.addEventListener('click', () => chatPanel?.classList.remove('is-open'));

  function appendChatBubble(sender, text, products = [], links = []) {
    if (!chatMessages) return;
    const msgWrap = document.createElement('div');
    msgWrap.className = `chat-msg ${sender === 'user' ? 'chat-msg-user' : 'chat-msg-bot'}`;

    const bubble = document.createElement('div');
    bubble.className = 'chat-bubble';
    // Render basic bold **text** safely using DOM nodes
    const parts = String(text).split(/(\*\*.*?\*\*)/g);
    parts.forEach((part) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        const strong = document.createElement('strong');
        strong.textContent = part.slice(2, -2);
        bubble.appendChild(strong);
      } else {
        bubble.appendChild(document.createTextNode(part));
      }
    });
    msgWrap.appendChild(bubble);

    if (products.length) {
      const stack = document.createElement('div');
      stack.className = 'chat-products-stack';
      products.forEach((p) => {
        const a = document.createElement('a');
        a.href = p.url;
        a.className = 'chat-product-card';
        const img = document.createElement('img');
        img.src = p.image;
        img.alt = p.name;
        const info = document.createElement('div');
        const title = document.createElement('strong');
        title.textContent = p.name;
        const price = document.createElement('span');
        price.textContent = `₹${Number(p.price).toLocaleString('en-IN')}${p.discount ? ` (${p.discount}% OFF)` : ''}`;
        info.appendChild(title);
        info.appendChild(price);
        a.appendChild(img);
        a.appendChild(info);
        stack.appendChild(a);
      });
      msgWrap.appendChild(stack);
    }

    if (links.length) {
      const row = document.createElement('div');
      row.className = 'chat-links-row';
      links.forEach((lnk) => {
        const a = document.createElement('a');
        a.href = lnk.url;
        a.className = 'chat-action-link';
        a.textContent = lnk.label;
        row.appendChild(a);
      });
      msgWrap.appendChild(row);
    }

    chatMessages.appendChild(msgWrap);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  async function sendChatMessage(text) {
    const trimmed = text.trim();
    if (!trimmed) return;
    appendChatBubble('user', trimmed);
    if (chatInput) chatInput.value = '';

    const typing = document.createElement('div');
    typing.className = 'chat-msg chat-msg-bot';
    typing.innerHTML = '<div class="chat-bubble typing-dots"><span></span><span></span><span></span></div>';
    chatMessages?.appendChild(typing);
    if (chatMessages) chatMessages.scrollTop = chatMessages.scrollHeight;

    try {
      const res = await fetch('/api/chatbot/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': csrfToken,
        },
        body: JSON.stringify({ message: trimmed }),
      });
      const data = await res.json();
      typing.remove();
      appendChatBubble('bot', data.reply, data.products || [], data.links || []);
    } catch (err) {
      typing.remove();
      appendChatBubble('bot', 'Sorry, I could not reach the boutique assistant right now.');
    }
  }

  chatForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    sendChatMessage(chatInput?.value || '');
  });

  document.querySelectorAll('#chat-quick-chips .chat-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      sendChatMessage(chip.dataset.prompt || chip.textContent);
    });
  });
})();
