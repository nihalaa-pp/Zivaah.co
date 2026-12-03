/* ==========================================================================
   Zivaah Shared Shell, Cards, Bag Drawer, Quick View, Reels & Chatbot
   ========================================================================== */
(() => {
  "use strict";

  const { apiFetch, escapeHtml, formatINR, getToken, setToken } =
    window.ZivaahAPI;

  const BRAND_CONTACT = {
    email: "zivaah.co@gmail.com",
    phones: [
      { label: "+91 83300 72698", tel: "+918330072698" },
      { label: "+91 94000 37023", tel: "+919400037023" },
      { label: "+91 77363 82335", tel: "+917736382335" },
    ],
    instagram: "https://www.instagram.com/zivaah.co",
    facebook: "https://www.facebook.com/share/19fn7Dytcu/?mibextid=wwXIfr",
    youtube: "https://www.youtube.com/@Zivaah-clothing",
  };

  function socialLinksMarkup() {
    return `
      <div class="social-pill-row">
        <a href="${BRAND_CONTACT.instagram}" target="_blank" rel="noopener noreferrer" class="social-pill-btn" aria-label="Zivaah Instagram">
          <svg viewBox="0 0 24 24" width="15" height="15" stroke="currentColor" fill="none" stroke-width="1.8"><rect x="2" y="2" width="20" height="20" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" /></svg>
          <span>Instagram</span>
        </a>
        <a href="${BRAND_CONTACT.facebook}" target="_blank" rel="noopener noreferrer" class="social-pill-btn" aria-label="Zivaah Facebook">
          <svg viewBox="0 0 24 24" width="15" height="15" stroke="currentColor" fill="none" stroke-width="1.8"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></svg>
          <span>Facebook</span>
        </a>
        <a href="${BRAND_CONTACT.youtube}" target="_blank" rel="noopener noreferrer" class="social-pill-btn" aria-label="Zivaah YouTube">
          <svg viewBox="0 0 24 24" width="15" height="15" stroke="currentColor" fill="none" stroke-width="1.8"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" /><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" fill="currentColor" stroke="none" /></svg>
          <span>YouTube</span>
        </a>
      </div>
    `;
  }

  window.ZivaahStoreState = {
    wishlistIds: new Set(),
    bag: { item_count: 0, items: [] },
    user: null,
  };

  function injectSharedShell() {
    const headerMount = document.getElementById("zivaah-header-mount");
    const footerMount = document.getElementById("zivaah-footer-mount");

    if (headerMount) {
      headerMount.innerHTML = `
        <div id="zivaah-preloader" class="zivaah-preloader" aria-hidden="true">
          <div class="preloader-curtain preloader-curtain-left"></div>
          <div class="preloader-curtain preloader-curtain-right"></div>
          <div class="preloader-center">
            <div class="preloader-emblem">
              <img src="images/zivaah-logo-gold.png" alt="Zivaah" class="preloader-logo" />
              <div class="preloader-stitch-line">
                <svg viewBox="0 0 220 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path class="stitch-path" d="M6 10 Q 55 2, 110 10 T 214 10" stroke="url(#goldStitch)" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="240" stroke-dashoffset="240" />
                  <defs>
                    <linearGradient id="goldStitch" x1="0" y1="0" x2="220" y2="0" gradientUnits="userSpaceOnUse">
                      <stop stop-color="#B0863E" /><stop offset="0.5" stop-color="#F4E2BC" /><stop offset="1" stop-color="#D4AF6A" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>
              <span class="preloader-tagline">OFFICE WEAR &amp; EVERYDAY CASUALS</span>
            </div>
          </div>
        </div>

        <div id="cursor-halo" class="cursor-halo" aria-hidden="true"></div>

        <div class="announcement-bar">
          <div class="marquee-track">
            <div class="marquee-content">
              <span><i class="spark">✦</i> NEW 9-TO-5 WORKWEAR &amp; CASUAL EDIT LIVE</span>
              <span><i class="spark">✦</i> FREE EXPRESS SHIPPING ABOVE ₹1,499</span>
              <span><i class="spark">✦</i> USE CODE <strong>ZIVAAH15</strong> FOR 15% OFF</span>
              <span><i class="spark">✦</i> USE CODE <strong>WORKWEAR20</strong> FOR 20% OFF</span>
              <span><i class="spark">✦</i> BREATHABLE LINEN, COTTON &amp; WRINKLE-RESISTANT CREPE</span>
            </div>
            <div class="marquee-content" aria-hidden="true">
              <span><i class="spark">✦</i> NEW 9-TO-5 WORKWEAR &amp; CASUAL EDIT LIVE</span>
              <span><i class="spark">✦</i> FREE EXPRESS SHIPPING ABOVE ₹1,499</span>
              <span><i class="spark">✦</i> USE CODE <strong>ZIVAAH15</strong> FOR 15% OFF</span>
              <span><i class="spark">✦</i> USE CODE <strong>WORKWEAR20</strong> FOR 20% OFF</span>
              <span><i class="spark">✦</i> BREATHABLE LINEN, COTTON &amp; WRINKLE-RESISTANT CREPE</span>
            </div>
          </div>
        </div>

        <header id="main-header" class="site-header">
          <div class="header-inner container">
            <button id="mobile-menu-toggle" class="icon-btn mobile-only" aria-label="Open Navigation">
              <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" fill="none" stroke-width="1.8">
                <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="17" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>

            <a href="index.html" class="brand-logo" aria-label="Zivaah Home">
              <img src="images/zivaah-logo-gold.png" alt="Zivaah" class="brand-logo-img" />
            </a>

            <nav class="desktop-nav" aria-label="Main Categories">
              <ul class="nav-list">
                <li class="nav-item has-mega">
                  <a href="shop.html?tag=new" class="nav-link">NEW IN</a>
                  <div class="mega-menu">
                    <div class="mega-grid container">
                      <div class="mega-col">
                        <h4>CURATED HIGHLIGHTS</h4>
                        <a href="shop.html?tag=new">Fresh Everyday Arrivals</a>
                        <a href="shop.html?tag=trending">Trending Office Styles</a>
                        <a href="shop.html?tag=bestseller">9-to-5 Bestsellers</a>
                        <a href="shop.html?tag=flash">Workday Flash Deals</a>
                      </div>
                      <div class="mega-col">
                        <h4>BY OCCASION</h4>
                        <a href="shop.html?occasion=Office+%26+Workwear">Office &amp; Workwear</a>
                        <a href="shop.html?occasion=Everyday+Casual">Everyday Casual</a>
                        <a href="shop.html?occasion=Boardroom+%26+Formal">Boardroom &amp; Formal</a>
                        <a href="shop.html?occasion=Desk+to+Dinner">Desk to Dinner</a>
                        <a href="shop.html?occasion=Weekend+%26+Travel">Weekend &amp; Travel</a>
                      </div>
                      <div class="mega-col">
                        <h4>ALL-DAY FABRICS</h4>
                        <a href="shop.html?fabric=Pure+Linen">Breathable Pure Linen</a>
                        <a href="shop.html?fabric=Cotton+Poplin">Crisp Cotton Poplin</a>
                        <a href="shop.html?fabric=Crepe+Chiffon">Wrinkle-Easy Crepe</a>
                        <a href="shop.html?fabric=Chanderi+Cotton">Handloom Chanderi Cotton</a>
                      </div>
                      <div class="mega-feature">
                        <img src="images/zivaah-brand.jpg" alt="Zivaah Signature" />
                        <div class="mega-feature-caption">
                          <span>SIGNATURE EDIT</span>
                          <strong>9-to-5 Tailored</strong>
                          <a href="shop.html?collection=9-to-5-tailored">Explore Workwear →</a>
                        </div>
                      </div>
                    </div>
                  </div>
                </li>

                <li class="nav-item has-mega">
                  <a href="shop.html" class="nav-link">OFFICE &amp; CASUAL</a>
                  <div class="mega-menu">
                    <div class="mega-grid container">
                      <div class="mega-col" id="mega-nav-categories"><h4>SHOP BY SILHOUETTE</h4></div>
                      <div class="mega-col" id="mega-nav-collections"><h4>COLLECTIONS</h4></div>
                      <div class="mega-col">
                        <h4>BUDGET EDITS</h4>
                        <a href="shop.html?max_price=2200">Under ₹2,200</a>
                        <a href="shop.html?max_price=3000">Under ₹3,000</a>
                        <a href="shop.html?min_discount=20">20% Off &amp; More</a>
                        <a href="shop.html?sort=rating">Top Rated Fits</a>
                      </div>
                      <div class="mega-feature">
                        <img src="images/zivaah-brand.jpg" alt="Zivaah Workwear" />
                        <div class="mega-feature-caption">
                          <span>EVERYDAY WARDROBE</span>
                          <strong>Explore Full Catalog</strong>
                          <a href="shop.html">View All Styles →</a>
                        </div>
                      </div>
                    </div>
                  </div>
                </li>

                <li class="nav-item"><a href="shop.html?occasion=Office+%26+Workwear" class="nav-link">OFFICE WEAR</a></li>
                <li class="nav-item"><a href="shop.html?occasion=Everyday+Casual" class="nav-link">CASUAL WEAR</a></li>
                <li class="nav-item"><a href="reels.html" class="nav-link">REELS <span class="nav-reel-dot">▶</span></a></li>
                <li class="nav-item"><a href="atelier.html" class="nav-link">OUR CRAFT</a></li>
              </ul>
            </nav>

            <div class="header-actions">
              <div class="search-wrapper" id="search-wrapper">
                <form id="header-search-form" class="search-form" autocomplete="off">
                  <svg class="search-icon" viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" fill="none" stroke-width="1.8">
                    <circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                  <input type="text" id="live-search-input" placeholder="Search Shirt Dresses, Linen, Kurtis..." aria-label="Search dresses" />
                </form>
                <div id="search-suggest-panel" class="search-suggest-panel"></div>
              </div>

              <button type="button" id="mobile-search-toggle" class="action-icon-btn mobile-search-btn" aria-label="Search dresses" aria-expanded="false">
                <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="none" stroke-width="1.8">
                  <circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </button>

              <a href="login.html" id="header-account-link" class="action-icon-btn" aria-label="Account" title="Sign In / My Orders">
                <svg viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" fill="none" stroke-width="1.7">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
                </svg>
              </a>

              <a href="wishlist.html" id="header-wishlist-link" class="action-icon-btn" aria-label="Wishlist" title="Saved Dresses (Sign in required)">
                <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" fill="none" stroke-width="1.7">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
                <span id="header-wishlist-count" class="badge-count is-zero">0</span>
              </a>

              <button id="open-bag-drawer" class="action-icon-btn bag-trigger" aria-label="Shopping Bag" title="Shopping Bag">
                <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" fill="none" stroke-width="1.7">
                  <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                  <line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 0 1-8 0" />
                </svg>
                <span id="header-bag-count" class="badge-count is-zero">0</span>
              </button>
            </div>
          </div>
        </header>

        <div id="mobile-nav-drawer" class="mobile-nav-drawer">
          <div class="mobile-nav-header">
            <img src="images/zivaah-logo-gold.png" alt="Zivaah" class="mobile-nav-logo" />
            <button id="close-mobile-nav" class="close-drawer-btn" aria-label="Close Menu">&times;</button>
          </div>
          <form id="mobile-drawer-search-form" class="mobile-drawer-search" autocomplete="off">
            <input type="search" id="mobile-drawer-search-input" placeholder="Search Shirt Dresses, Kurtis..." aria-label="Search dresses" />
            <button type="submit" aria-label="Search">→</button>
          </form>
          <div class="mobile-nav-links">
            <a href="index.html">Home</a>
            <a href="shop.html">Shop All Office &amp; Casual</a>
            <a href="shop.html?occasion=Office+%26+Workwear">Office Wear</a>
            <a href="shop.html?occasion=Everyday+Casual">Everyday Casuals</a>
            <a href="reels.html">Style Reels &amp; Video Shorts</a>
            <a href="atelier.html">Our Craft</a>
            <a href="my-orders.html">My Orders &amp; Invoices</a>
            <a href="wishlist.html">Wishlist</a>
            <a href="bag.html">Shopping Bag</a>
            <a href="${escapeHtml(window.ZIVAAH_ADMIN_URL || "#")}">Store Admin Portal ↗</a>
          </div>
          <div class="mobile-nav-contact">
            <span class="eyebrow-gold">CONNECT WITH ZIVAAH</span>
            <a href="mailto:${BRAND_CONTACT.email}" class="mobile-contact-link">${BRAND_CONTACT.email}</a>
            <div class="mobile-phones-list">
              ${BRAND_CONTACT.phones.map((p) => `<a href="tel:${p.tel}">${p.label}</a>`).join('')}
            </div>
            ${socialLinksMarkup()}
          </div>
        </div>
      `;
    }

    if (footerMount) {
      footerMount.innerHTML = `
        <footer class="site-footer">
          <div class="footer-velvet-top">
            <div class="container footer-newsletter-box reveal">
              <div class="footer-newsletter-copy">
                <span class="eyebrow-gold">THE WORKDAY EDIT</span>
                <h3>Unlock Early Workwear Drops &amp; 15% Off</h3>
                <p>Sign up for breathable linen launches, capsule styling guides, and member offers.</p>
              </div>
              <form id="newsletter-form" class="newsletter-form">
                <input type="email" id="newsletter-email" placeholder="Enter your email address" required />
                <button type="submit" class="btn-gold-shimmer">Join Zivaah</button>
              </form>
            </div>
          </div>

          <div class="container footer-main">
            <div class="footer-brand-col">
              <div class="footer-velvet-crest"><img src="images/zivaah-brand.jpg" alt="Zivaah Velvet Crest" /></div>
              <p class="footer-desc">Zivaah creates thoughtfully tailored office wear and effortless casual dresses — combining deep pockets, breathable natural fabrics, and refined everyday polish.</p>
              <div class="footer-social-wrap">
                ${socialLinksMarkup()}
              </div>
            </div>

            <div class="footer-links-col">
              <h5>OFFICE &amp; CASUAL</h5>
              <a href="shop.html?category=workwear-midis">Workwear Midis</a>
              <a href="shop.html?category=everyday-kurtis">Everyday Kurtis</a>
              <a href="shop.html?category=wrap-belted">Wrap &amp; Belted Dresses</a>
              <a href="shop.html?category=coord-sets">Tailored &amp; Blazers</a>
              <a href="shop.html?category=casual-maxis">Casual Maxis</a>
              <a href="shop.html?category=maxi-dress">Maxi Dress</a>
            </div>

            <div class="footer-links-col">
              <h5>CURATED EDITS</h5>
              <a href="atelier.html">Our Craft &amp; Fabrics</a>
              <a href="shop.html?collection=9-to-5-tailored">9-to-5 Tailored</a>
              <a href="shop.html?collection=linen-cotton-loom">Linen &amp; Cotton Loom</a>
              <a href="shop.html?collection=desk-to-dinner-edit">Desk to Dinner</a>
              <a href="shop.html?collection=weekend-ease">Weekend Ease</a>
              <a href="shop.html?collection=everyday-elegance">Everyday Elegance</a>
            </div>

            <div class="footer-links-col">
              <h5>CLIENT CONCIERGE</h5>
              <a href="my-orders.html">My Orders &amp; PDF Invoices</a>
              <a href="bag.html">Shopping Bag</a>
              <a href="wishlist.html">Saved Wishlist</a>
              <a href="reels.html">Dress Reels &amp; Shorts</a>
              <a href="${escapeHtml(window.ZIVAAH_ADMIN_URL || "#")}">Store Owner Admin ↗</a>
              <div class="footer-contact-block">
                <a href="mailto:${BRAND_CONTACT.email}">✉ ${BRAND_CONTACT.email}</a>
                ${BRAND_CONTACT.phones.map((p) => `<a href="tel:${p.tel}">📞 ${p.label}</a>`).join('')}
              </div>
              <span class="footer-note">Promo Codes: <code>ZIVAAH15</code> &bull; <code>WORKWEAR20</code></span>
            </div>
          </div>

          <div class="footer-bottom">
            <div class="container footer-bottom-inner">
              <span>&copy; 2026 ZIVAAH WORKWEAR &amp; CASUALS. Decoupled Storefront.</span>
              <div class="footer-badges">
                <span>Breathable Natural Fabrics</span><span>&bull;</span>
                <span>Deep Functional Pockets</span><span>&bull;</span>
                <span>Easy 14-Day Exchanges</span>
              </div>
            </div>
          </div>
        </footer>

        <div id="drawer-backdrop" class="drawer-backdrop"></div>
        <aside id="bag-drawer" class="bag-drawer" aria-label="Shopping Bag">
          <div class="bag-drawer-header">
            <div>
              <span class="eyebrow-gold">YOUR SELECTION</span>
              <h3>Shopping Bag (<span id="drawer-bag-count">0</span>)</h3>
            </div>
            <button id="close-bag-drawer" class="close-drawer-btn" aria-label="Close Bag">&times;</button>
          </div>
          <div id="bag-drawer-body" class="bag-drawer-body"></div>
        </aside>

        <div id="quick-view-modal" class="zivaah-modal" aria-hidden="true">
          <div class="modal-backdrop" id="quick-view-backdrop"></div>
          <div class="modal-dialog">
            <button id="close-quick-view" class="modal-close-btn" aria-label="Close Quick View">&times;</button>
            <div id="quick-view-content"></div>
          </div>
        </div>

        <div id="reel-player-modal" class="reel-modal" aria-hidden="true">
          <div class="reel-modal-backdrop" id="reel-modal-backdrop"></div>
          <div class="reel-modal-stage">
            <button type="button" id="close-reel-modal" class="reel-close-btn" aria-label="Close Reel">&times;</button>
            <button type="button" id="reel-prev-btn" class="reel-step-btn reel-step-prev" aria-label="Previous Reel">‹</button>
            <div class="reel-phone-frame">
              <div id="reel-video-container" class="reel-video-container"></div>
              <button type="button" id="reel-mute-btn" class="reel-mute-btn" aria-label="Toggle Sound">🔇</button>
              <div class="reel-modal-overlay">
                <span class="reel-views-pill" id="rm-views">✦ 140 views</span>
                <h3 id="rm-title"></h3>
                <p id="rm-caption"></p>
                <div id="rm-shop-card" class="rm-shop-card">
                  <img id="rm-dress-img" src="" alt="" />
                  <div class="rm-shop-meta">
                    <strong id="rm-dress-name"></strong>
                    <span id="rm-dress-price"></span>
                    <div class="rm-size-row">
                      <select id="rm-size-select" aria-label="Select size">
                        <option value="XS">XS</option><option value="S">S</option>
                        <option value="M" selected>M</option><option value="L">L</option><option value="XL">XL</option>
                      </select>
                      <button type="button" id="rm-add-bag-btn" class="btn-gold-shimmer m-btn-sm">Add to Bag</button>
                      <a id="rm-dress-link" href="#" class="rm-view-link">View</a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <button type="button" id="reel-next-btn" class="reel-step-btn reel-step-next" aria-label="Next Reel">›</button>
          </div>
        </div>

        <div id="toast-container" class="toast-container" aria-live="polite"></div>

        <button type="button" id="zivaah-chat-launcher" class="zivaah-chat-launcher" aria-label="Open Zivaah Stylist Chat">
          <span class="chat-pulse"></span><span class="chat-icon">✦</span><span class="chat-label">Zivaah Stylist</span>
        </button>

        <section id="zivaah-chat-panel" class="zivaah-chat-panel" aria-label="Zivaah Stylist Chatbot">
          <header class="chat-header">
            <div class="chat-header-brand">
              <div class="chat-avatar">Z</div>
              <div><strong>Zivaah Stylist</strong><span>Office &amp; Casual Assistant &bull; Online</span></div>
            </div>
            <button type="button" id="close-chat-panel" class="chat-close-btn" aria-label="Close Chat">&times;</button>
          </header>
          <div id="chat-messages" class="chat-messages">
            <div class="chat-msg chat-msg-bot">
              <div class="chat-bubble">Welcome to <strong>Zivaah</strong>! Ask me for office wear under your budget, casual wraps, discount codes, size fit, or order tracking.</div>
            </div>
          </div>
          <div class="chat-quick-chips" id="chat-quick-chips">
            <button type="button" class="chat-chip" data-prompt="Office wear under 2600">Office wear under ₹2,600</button>
            <button type="button" class="chat-chip" data-prompt="What promo codes do you have?">Promo codes</button>
            <button type="button" class="chat-chip" data-prompt="Track my order">Track my order</button>
            <button type="button" class="chat-chip" data-prompt="Watch dress reels">Dress reels ▶</button>
            <button type="button" class="chat-chip" data-prompt="Size guide">Size guide</button>
            <button type="button" class="chat-chip" data-prompt="Contact & Instagram links">Contact &amp; Social</button>
          </div>
          <form id="chat-input-form" class="chat-input-form">
            <input type="text" id="chat-user-input" placeholder="Ask about dresses, offers, or order ID..." autocomplete="off" />
            <button type="submit" aria-label="Send message">➤</button>
          </form>
        </section>
      `;
    }
  }

  function redirectToLogin(reason = '', nextTarget = '') {
    const file = window.location.pathname.split('/').pop() || 'index.html';
    const current = `${file}${window.location.search}`;
    const qs = new URLSearchParams({ next: nextTarget || current });
    if (reason) qs.set('reason', reason);
    window.location.href = `login.html?${qs.toString()}`;
  }

  function showToast(msg) {
    const tc = document.getElementById("toast-container");
    if (!tc || !msg) return;
    const el = document.createElement("div");
    el.className = "zivaah-toast";
    el.textContent = msg;
    tc.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      setTimeout(() => el.remove(), 300);
    }, 3200);
  }

  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          if (entry.target.classList.contains("reveal-stagger")) {
            Array.from(entry.target.children).forEach((ch, idx) => {
              ch.style.transitionDelay = `${idx * 75}ms`;
            });
          }
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 },
  );

  function observeReveals(root = document) {
    root
      .querySelectorAll(".reveal, .reveal-stagger, .reveal-card")
      .forEach((el) => revealObserver.observe(el));
  }

  function renderDressCard(d) {
    const isWish = window.ZivaahStoreState.wishlistIds.has(d.id);
    const sizes = (d.variants || []).filter((v) => v.stock > 0);
    const sizeBtns = sizes.length
      ? sizes
          .map(
            (v) =>
              `<button type="button" class="quick-add-size-btn" data-dress-id="${d.id}" data-size="${escapeHtml(v.size)}">${escapeHtml(v.size)}</button>`,
          )
          .join("")
      : `<button type="button" class="quick-add-size-btn" data-dress-id="${d.id}" data-size="M">M</button>`;

    return `
      <article class="dress-card reveal-card" data-dress-id="${d.id}">
        <div class="dress-media">
          <a href="${escapeHtml(d.url)}" class="dress-img-link" aria-label="${escapeHtml(d.name)}">
            <img src="${escapeHtml(d.primary_image)}" alt="${escapeHtml(d.name)}" class="dress-img-primary" loading="lazy" />
            ${d.secondary_image ? `<img src="${escapeHtml(d.secondary_image)}" alt="${escapeHtml(d.name)} detail" class="dress-img-secondary" loading="lazy" />` : ""}
          </a>
          <div class="dress-badges">
            ${d.discount_percent > 0 ? `<span class="badge-discount">${d.discount_percent}% OFF</span>` : ""}
            ${d.is_new_arrival ? '<span class="badge-tag">NEW IN</span>' : d.is_trending ? '<span class="badge-tag badge-gold">TRENDING</span>' : ""}
            ${d.has_video ? '<span class="badge-tag badge-video">▶ VIDEO</span>' : ""}
          </div>
          <div class="dress-card-actions">
            <button type="button" class="card-action-btn wishlist-btn ${isWish ? "is-active" : ""}" data-dress-id="${d.id}" aria-label="Toggle Wishlist">
              <svg viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" fill="${isWish ? "currentColor" : "none"}" stroke-width="1.8">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
            </button>
            <button type="button" class="card-action-btn quick-view-btn" data-slug="${escapeHtml(d.slug)}" aria-label="Quick View">
              <svg viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" fill="none" stroke-width="1.8">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
              </svg>
            </button>
          </div>
          <div class="quick-size-tray">
            <span class="quick-size-label">QUICK ADD TO BAG</span>
            <div class="quick-size-buttons">${sizeBtns}</div>
          </div>
        </div>
        <div class="dress-info">
          <div class="dress-meta-top">
            <span class="dress-brand">${escapeHtml(d.brand_line)}</span>
            <span class="dress-rating"><span class="star">★</span> ${d.rating}</span>
          </div>
          <h3 class="dress-title"><a href="${escapeHtml(d.url)}">${escapeHtml(d.name)}</a></h3>
          <div class="dress-fabric-row">
            <span class="color-dot" style="background-color:${escapeHtml(d.color_hex)};"></span>
            <span>${escapeHtml(d.fabric)} &bull; ${escapeHtml(d.color_name)}</span>
          </div>
          <div class="dress-price-row">
            <span class="price-current">${formatINR(d.price)}</span>
            ${d.mrp > d.price ? `<span class="price-mrp">${formatINR(d.mrp)}</span><span class="price-save">Save ${formatINR(d.savings)}</span>` : ""}
          </div>
        </div>
      </article>
    `;
  }

  function renderBagDrawer(bag) {
    window.ZivaahStoreState.bag = bag;
    [
      document.getElementById("header-bag-count"),
      document.getElementById("drawer-bag-count"),
    ].forEach((b) => {
      if (!b) return;
      b.textContent = bag.item_count;
      b.classList.toggle("is-zero", bag.item_count === 0);
      b.classList.remove("is-pop");
      void b.offsetWidth;
      b.classList.add("is-pop");
    });

    const body = document.getElementById("bag-drawer-body");
    if (!body) return;
    if (!bag.items || bag.items.length === 0) {
      body.innerHTML = `
        <div class="drawer-empty-state">
          <div class="empty-icon">✦</div>
          <h4>Your Zivaah Bag is Empty</h4>
          <p>Discover tailored shirt dresses, breathable linen midis, everyday kurtis, and wrap silhouettes.</p>
          <a href="shop.html" class="btn-burgundy-pill">Explore Dresses</a>
        </div>
      `;
      return;
    }

    const shipText =
      bag.free_shipping_remaining === 0
        ? "<p>✦ Unlocked <strong>Complimentary Express Shipping</strong></p>"
        : `<p>Add <strong>${formatINR(bag.free_shipping_remaining)}</strong> more for complimentary express shipping</p>`;

    body.innerHTML = `
      <div class="drawer-shipping-banner">
        ${shipText}
        <div class="shipping-progress-track"><div class="shipping-progress-fill" style="width:${bag.free_shipping_progress}%"></div></div>
      </div>
      <div class="drawer-items-list">
        ${bag.items
          .map(
            (it) => `
          <div class="drawer-item" data-item-id="${it.id}">
            <a href="${escapeHtml(it.url)}" class="drawer-item-img"><img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.dress_name)}" /></a>
            <div class="drawer-item-info">
              <span class="drawer-item-brand">${escapeHtml(it.brand_line)}</span>
              <a href="${escapeHtml(it.url)}" class="drawer-item-title">${escapeHtml(it.dress_name)}</a>
              <div class="drawer-item-meta"><span>Size: <strong>${escapeHtml(it.size)}</strong></span><span>&bull;</span><span>${escapeHtml(it.color_name)}</span></div>
              <div class="drawer-item-controls">
                <div class="qty-stepper">
                  <button type="button" class="qty-btn" data-item-id="${it.id}" data-action="dec">−</button>
                  <span class="qty-val">${it.quantity}</span>
                  <button type="button" class="qty-btn" data-item-id="${it.id}" data-action="inc">+</button>
                </div>
                <span class="drawer-item-price">${formatINR(it.line_total)}</span>
              </div>
            </div>
            <button type="button" class="drawer-remove-btn" data-item-id="${it.id}" data-action="remove">&times;</button>
          </div>
        `,
          )
          .join("")}
      </div>
      <div class="drawer-promo-box">
        <form id="drawer-promo-form" class="drawer-promo-form">
          <input type="text" id="drawer-promo-input" value="${escapeHtml(bag.promo_code)}" placeholder="Promo code (ZIVAAH15 / WORKWEAR20)" />
          <button type="submit">Apply</button>
        </form>
      </div>
      <div class="drawer-footer">
        <div class="drawer-totals">
          <div class="total-row"><span>Subtotal</span><span>${formatINR(bag.subtotal)}</span></div>
          ${bag.discount_amount > 0 ? `<div class="total-row discount-row"><span>Promo (${escapeHtml(bag.promo_code)})</span><span>−${formatINR(bag.discount_amount)}</span></div>` : ""}
          <div class="total-row"><span>Express Shipping</span><span>${bag.shipping_fee === 0 ? "FREE" : formatINR(bag.shipping_fee)}</span></div>
          <div class="total-row grand-total"><span>Estimated Total</span><span>${formatINR(bag.total)}</span></div>
        </div>
        <div class="drawer-cta-stack">
          ${window.ZivaahStoreState.user
            ? '<a href="checkout.html" class="btn-gold-shimmer btn-full">Proceed to Checkout</a>'
            : '<a href="login.html?next=checkout.html&amp;reason=checkout" class="btn-gold-shimmer btn-full">Sign In to Checkout</a>'}
          <a href="bag.html" class="btn-outline-velvet btn-full">View Full Bag</a>
        </div>
      </div>
    `;
  }

  function openBagDrawer() {
    document.getElementById("bag-drawer")?.classList.add("is-open");
    document.getElementById("drawer-backdrop")?.classList.add("is-open");
  }

  function closeAllDrawers() {
    document.getElementById("bag-drawer")?.classList.remove("is-open");
    document.getElementById("mobile-nav-drawer")?.classList.remove("is-open");
    document.getElementById("filter-sidebar")?.classList.remove("is-open");
    document.getElementById("drawer-backdrop")?.classList.remove("is-open");
  }

  async function addToBag(dressId, size = "M", quantity = 1) {
    try {
      const data = await apiFetch("/api/bag/add/", {
        method: "POST",
        body: JSON.stringify({ dress_id: dressId, size, quantity }),
      });
      if (data.ok) {
        renderBagDrawer(data.bag);
        showToast(data.message);
        openBagDrawer();
      }
    } catch (e) {
      showToast(e.message);
    }
  }

  async function updateBagItem(itemId, action) {
    try {
      const data = await apiFetch("/api/bag/update/", {
        method: "POST",
        body: JSON.stringify({ item_id: itemId, action }),
      });
      renderBagDrawer(data.bag);
      if (window.ZivaahOnBagUpdated) window.ZivaahOnBagUpdated(data.bag);
    } catch (e) {
      showToast(e.message);
    }
  }

  async function applyPromo(code) {
    try {
      const data = await apiFetch("/api/bag/promo/", {
        method: "POST",
        body: JSON.stringify({ promo_code: code }),
      });
      renderBagDrawer(data.bag);
      showToast(data.message);
      if (window.ZivaahOnBagUpdated) window.ZivaahOnBagUpdated(data.bag);
    } catch (e) {
      showToast(e.message);
    }
  }

  async function openQuickView(slug) {
    const modal = document.getElementById("quick-view-modal");
    const content = document.getElementById("quick-view-content");
    if (!modal || !content) return;
    try {
      const res = await apiFetch(`/api/dresses/${encodeURIComponent(slug)}/`);
      const d = res.dress;
      const pills = (d.variants || [])
        .map(
          (v) =>
            `<button type="button" class="size-pill ${v.size === "M" ? "is-selected" : ""}" data-size="${escapeHtml(v.size)}" ${v.stock === 0 ? "disabled" : ""}>${escapeHtml(v.size)}</button>`,
        )
        .join("");

      content.innerHTML = `
        <div class="quick-view-grid">
          <div class="quick-view-media">
            <img src="${escapeHtml(d.primary_image)}" alt="${escapeHtml(d.name)}" />
            ${d.discount_percent > 0 ? `<span class="badge-discount">${d.discount_percent}% OFF</span>` : ""}
          </div>
          <div class="quick-view-details">
            <span class="eyebrow-burgundy">${escapeHtml(d.brand_line)} &bull; ${escapeHtml(d.category.name)}</span>
            <h2 class="qv-title">${escapeHtml(d.name)}</h2>
            <div class="qv-rating-row"><span class="star-pill">★ ${d.rating}</span><span class="muted">${d.review_count} verified reviews</span><span>SKU: ${escapeHtml(d.sku)}</span></div>
            <div class="qv-price-row">
              <span class="qv-price">${formatINR(d.price)}</span>
              ${d.mrp > d.price ? `<span class="qv-mrp">${formatINR(d.mrp)}</span><span class="qv-save">Save ${formatINR(d.savings)} (${d.discount_percent}% off)</span>` : ""}
            </div>
            <p class="qv-desc">${escapeHtml(d.short_description)}</p>
            <div class="qv-specs">
              <div><span>Fabric</span><strong>${escapeHtml(d.fabric)}</strong></div>
              <div><span>Occasion</span><strong>${escapeHtml(d.occasion)}</strong></div>
              <div><span>Color</span><strong><i class="color-dot" style="background:${escapeHtml(d.color_hex)}"></i> ${escapeHtml(d.color_name)}</strong></div>
              <div><span>Fit</span><strong>${escapeHtml(d.fit_type)}</strong></div>
            </div>
            <div class="qv-size-block">
              <div class="qv-size-head"><span>Select Size</span><a href="${escapeHtml(d.url)}#size-guide">Size Guide</a></div>
              <div class="qv-size-pills">${pills}</div>
            </div>
            <div class="qv-actions">
              <button type="button" id="qv-add-to-bag" class="btn-burgundy-pill btn-flex" data-dress-id="${d.id}">Add to Bag</button>
              <a href="${escapeHtml(d.url)}" class="btn-outline-gold">Full Details →</a>
            </div>
          </div>
        </div>
      `;
      modal.classList.add("is-open");

      const pillEls = content.querySelectorAll(".size-pill");
      pillEls.forEach((p) =>
        p.addEventListener("click", () => {
          pillEls.forEach((x) => x.classList.remove("is-selected"));
          p.classList.add("is-selected");
        }),
      );
      content.querySelector("#qv-add-to-bag")?.addEventListener("click", () => {
        const size =
          content.querySelector(".size-pill.is-selected")?.dataset.size || "M";
        modal.classList.remove("is-open");
        addToBag(d.id, size, 1);
      });
    } catch (e) {
      showToast(e.message);
    }
  }

  function renderReelCards(reels) {
    return reels
      .map(
        (r, idx) => `
      <article class="reel-card js-open-reel" data-reel-index="${idx}" data-reel-id="${r.id}"
        data-title="${escapeHtml(r.title)}" data-caption="${escapeHtml(r.caption)}"
        data-video-src="${escapeHtml(r.video_src || "")}" data-embed-url="${escapeHtml(r.embed_url || "")}"
        data-poster="${escapeHtml(r.poster_url || "")}" data-views="${r.views_count}"
        ${r.dress ? `data-dress-id="${r.dress.id}" data-dress-name="${escapeHtml(r.dress.name)}" data-dress-price="${formatINR(r.dress.price)}" data-dress-url="${escapeHtml(r.dress.url)}" data-dress-img="${escapeHtml(r.dress.primary_image)}"` : ""}>
        <div class="reel-media">
          ${r.video_src ? `<video src="${escapeHtml(r.video_src)}" poster="${escapeHtml(r.poster_url || "")}" muted loop playsinline preload="metadata" class="reel-hover-video"></video>` : `<img src="${escapeHtml(r.poster_url || "")}" alt="${escapeHtml(r.title)}" class="reel-poster-img" />`}
          <div class="reel-scrim"></div>
          <div class="reel-top-badges"><span class="reel-live-badge">▶ REEL</span><span class="reel-dur-badge">${escapeHtml(r.duration_label)}</span></div>
          <div class="reel-play-center">▶</div>
          <div class="reel-bottom-info">
            <h4>${escapeHtml(r.title)}</h4>
            ${r.dress ? `<div class="reel-shop-mini"><img src="${escapeHtml(r.dress.primary_image)}" alt="" /><div><strong>${escapeHtml(r.dress.name)}</strong><span>${formatINR(r.dress.price)} &bull; Tap to Shop</span></div></div>` : ""}
          </div>
        </div>
      </article>
    `,
      )
      .join("");
  }

  function bindReelCards(root = document) {
    const cards = Array.from(document.querySelectorAll(".js-open-reel"));
    root.querySelectorAll(".js-open-reel").forEach((card) => {
      const vid = card.querySelector(".reel-hover-video");
      if (vid) {
        card.addEventListener("mouseenter", () => vid.play().catch(() => {}));
        card.addEventListener("mouseleave", () => {
          vid.pause();
          vid.currentTime = 0;
        });
      }
      card.addEventListener("click", () =>
        openReelModal(cards, parseInt(card.dataset.reelIndex || "0", 10)),
      );
    });
  }

  let currentReelsList = [];
  let activeReelIdx = 0;
  let reelMuted = true;

  function openReelModal(cards, idx) {
    currentReelsList = cards;
    const modal = document.getElementById("reel-player-modal");
    const wrap = document.getElementById("reel-video-container");
    const muteBtn = document.getElementById("reel-mute-btn");
    if (!modal || !cards.length) return;
    activeReelIdx = (idx + cards.length) % cards.length;
    const d = cards[activeReelIdx].dataset;

    document.getElementById("rm-title").textContent = d.title || "";
    document.getElementById("rm-caption").textContent = d.caption || "";
    document.getElementById("rm-views").textContent =
      `✦ ${d.views || "120"} views`;

    const shopCard = document.getElementById("rm-shop-card");
    if (d.dressId) {
      shopCard.classList.remove("is-hidden");
      document.getElementById("rm-dress-img").src = d.dressImg || "";
      document.getElementById("rm-dress-name").textContent = d.dressName || "";
      document.getElementById("rm-dress-price").textContent =
        d.dressPrice || "";
      document.getElementById("rm-dress-link").href = d.dressUrl || "#";
      document.getElementById("rm-add-bag-btn").dataset.dressId = d.dressId;
    } else {
      shopCard.classList.add("is-hidden");
    }

    if (d.videoSrc) {
      wrap.innerHTML = `<video src="${escapeHtml(d.videoSrc)}" poster="${escapeHtml(d.poster || "")}" autoplay loop ${reelMuted ? "muted" : ""} playsinline></video>`;
      if (muteBtn) muteBtn.style.display = "grid";
    } else if (d.embedUrl) {
      wrap.innerHTML = `<iframe src="${escapeHtml(d.embedUrl)}" allowfullscreen></iframe>`;
      if (muteBtn) muteBtn.style.display = "none";
    } else {
      wrap.innerHTML = `<img src="${escapeHtml(d.poster || "")}" alt="" style="width:100%;height:100%;object-fit:cover;" />`;
      if (muteBtn) muteBtn.style.display = "none";
    }
    modal.classList.add("is-open");

    if (d.reelId) {
      apiFetch(`/api/reels/${d.reelId}/view/`, { method: "POST" }).catch(
        () => {},
      );
    }
  }

  function wireGlobalEvents() {
    // Preloader
    const preloader = document.getElementById("zivaah-preloader");
    if (preloader) {
      if (sessionStorage.getItem("zivaah_intro_seen"))
        preloader.classList.add("is-hidden");
      else {
        sessionStorage.setItem("zivaah_intro_seen", "1");
        setTimeout(() => {
          preloader.classList.add("is-opening");
          setTimeout(() => preloader.classList.add("is-hidden"), 850);
        }, 850);
      }
    }

    // Cursor halo
    const halo = document.getElementById("cursor-halo");
    if (halo && window.matchMedia("(hover: hover)").matches) {
      document.addEventListener("mousemove", (e) => {
        halo.style.opacity = "1";
        halo.style.left = `${e.clientX}px`;
        halo.style.top = `${e.clientY}px`;
      });
      document.addEventListener("mouseleave", () => {
        halo.style.opacity = "0";
      });
    }

    // Header scroll
    const header = document.getElementById("main-header");
    if (header) {
      window.addEventListener(
        "scroll",
        () => header.classList.toggle("is-scrolled", window.scrollY > 36),
        { passive: true },
      );
    }

    // Drawers & Mobile Search
    document
      .getElementById("open-bag-drawer")
      ?.addEventListener("click", openBagDrawer);
    document
      .getElementById("close-bag-drawer")
      ?.addEventListener("click", closeAllDrawers);
    document
      .getElementById("drawer-backdrop")
      ?.addEventListener("click", closeAllDrawers);
    document
      .getElementById("mobile-menu-toggle")
      ?.addEventListener("click", () => {
        header?.classList.remove("is-search-open");
        document.getElementById("mobile-nav-drawer")?.classList.add("is-open");
        document.getElementById("drawer-backdrop")?.classList.add("is-open");
      });
    document
      .getElementById("close-mobile-nav")
      ?.addEventListener("click", closeAllDrawers);
    document.querySelectorAll("#mobile-nav-drawer a").forEach((link) => {
      link.addEventListener("click", closeAllDrawers);
    });
    document
      .getElementById("mobile-drawer-search-form")
      ?.addEventListener("submit", (e) => {
        e.preventDefault();
        const q =
          document.getElementById("mobile-drawer-search-input")?.value.trim() ||
          "";
        closeAllDrawers();
        window.location.href = `shop.html?q=${encodeURIComponent(q)}`;
      });
    const mobSearchBtn = document.getElementById("mobile-search-toggle");
    mobSearchBtn?.addEventListener("click", () => {
      const open = header?.classList.toggle("is-search-open");
      mobSearchBtn.setAttribute("aria-expanded", open ? "true" : "false");
      if (open)
        setTimeout(
          () => document.getElementById("live-search-input")?.focus(),
          60,
        );
    });

    // Quick view modal close
    document
      .getElementById("close-quick-view")
      ?.addEventListener("click", () =>
        document
          .getElementById("quick-view-modal")
          ?.classList.remove("is-open"),
      );
    document
      .getElementById("quick-view-backdrop")
      ?.addEventListener("click", () =>
        document
          .getElementById("quick-view-modal")
          ?.classList.remove("is-open"),
      );

    // Reels modal controls
    const closeReel = () => {
      document.getElementById("reel-player-modal")?.classList.remove("is-open");
      const wrap = document.getElementById("reel-video-container");
      if (wrap) wrap.innerHTML = "";
    };
    document
      .getElementById("close-reel-modal")
      ?.addEventListener("click", closeReel);
    document
      .getElementById("reel-modal-backdrop")
      ?.addEventListener("click", closeReel);
    document
      .getElementById("reel-prev-btn")
      ?.addEventListener("click", () =>
        openReelModal(currentReelsList, activeReelIdx - 1),
      );
    document
      .getElementById("reel-next-btn")
      ?.addEventListener("click", () =>
        openReelModal(currentReelsList, activeReelIdx + 1),
      );
    document.getElementById("reel-mute-btn")?.addEventListener("click", (e) => {
      reelMuted = !reelMuted;
      e.currentTarget.textContent = reelMuted ? "🔇" : "🔊";
      const v = document.querySelector("#reel-video-container video");
      if (v) v.muted = reelMuted;
    });
    document
      .getElementById("rm-add-bag-btn")
      ?.addEventListener("click", (e) => {
        const size = document.getElementById("rm-size-select")?.value || "M";
        closeReel();
        addToBag(e.currentTarget.dataset.dressId, size, 1);
      });
    const reelFrame = document.querySelector(
      "#reel-player-modal .reel-phone-frame",
    );
    if (reelFrame) {
      let reelStartX = 0;
      let reelStartY = 0;
      reelFrame.addEventListener(
        "touchstart",
        (e) => {
          reelStartX = e.touches[0].clientX;
          reelStartY = e.touches[0].clientY;
        },
        { passive: true },
      );
      reelFrame.addEventListener(
        "touchend",
        (e) => {
          const dx = e.changedTouches[0].clientX - reelStartX;
          const dy = e.changedTouches[0].clientY - reelStartY;
          if (Math.abs(dy) > 48 && Math.abs(dy) > Math.abs(dx)) {
            openReelModal(currentReelsList, activeReelIdx + (dy < 0 ? 1 : -1));
          } else if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) {
            openReelModal(currentReelsList, activeReelIdx + (dx < 0 ? 1 : -1));
          }
        },
        { passive: true },
      );
    }

    // Global card/drawer delegation
    document.addEventListener("click", async (e) => {
      const qsb = e.target.closest(".quick-add-size-btn");
      if (qsb) {
        e.preventDefault();
        addToBag(qsb.dataset.dressId, qsb.dataset.size, 1);
        return;
      }

      const qb = e.target.closest(
        ".qty-btn[data-item-id], .drawer-remove-btn[data-item-id], .page-qty-btn[data-item-id]",
      );
      if (qb) {
        updateBagItem(qb.dataset.itemId, qb.dataset.action);
        return;
      }

      const wb = e.target.closest(".wishlist-btn");
      if (wb) {
        e.preventDefault();
        if (!window.ZivaahStoreState.user) {
          sessionStorage.setItem("zivaah_pending_wish", wb.dataset.dressId);
          showToast("Please sign in to save dresses to your Wishlist.");
          setTimeout(() => redirectToLogin("wishlist"), 350);
          return;
        }
        try {
          const data = await apiFetch("/api/wishlist/toggle/", {
            method: "POST",
            body: JSON.stringify({ dress_id: wb.dataset.dressId }),
          });
          window.ZivaahStoreState.wishlistIds = new Set(
            data.wishlist_ids || [],
          );
          document
            .querySelectorAll(
              `.wishlist-btn[data-dress-id="${wb.dataset.dressId}"]`,
            )
            .forEach((btn) => {
              btn.classList.toggle("is-active", data.wishlisted);
              const svg = btn.querySelector("svg");
              if (svg)
                svg.setAttribute(
                  "fill",
                  data.wishlisted ? "currentColor" : "none",
                );
            });
          const wBadge = document.getElementById("header-wishlist-count");
          if (wBadge) {
            wBadge.textContent = data.count;
            wBadge.classList.toggle("is-zero", data.count === 0);
          }
          showToast(data.message);
        } catch (err) {
          if (err.status === 401) {
            setToken("");
            window.ZivaahStoreState.user = null;
            sessionStorage.setItem("zivaah_pending_wish", wb.dataset.dressId);
            redirectToLogin("wishlist");
            return;
          }
          showToast(err.message);
        }
        return;
      }

      const qv = e.target.closest(".quick-view-btn");
      if (qv) {
        e.preventDefault();
        openQuickView(qv.dataset.slug);
      }
    });

    document.addEventListener("submit", (e) => {
      if (e.target.id === "drawer-promo-form") {
        e.preventDefault();
        applyPromo(document.getElementById("drawer-promo-input")?.value || "");
      }
    });

    // Live Search
    const searchInput = document.getElementById("live-search-input");
    const searchPanel = document.getElementById("search-suggest-panel");
    document
      .getElementById("header-search-form")
      ?.addEventListener("submit", (e) => {
        e.preventDefault();
        window.location.href = `shop.html?q=${encodeURIComponent(searchInput?.value.trim() || "")}`;
      });
    let searchDebounce = null;
    if (searchInput && searchPanel) {
      searchInput.addEventListener("input", () => {
        clearTimeout(searchDebounce);
        const q = searchInput.value.trim();
        if (q.length < 2) {
          searchPanel.classList.remove("is-open");
          return;
        }
        searchDebounce = setTimeout(async () => {
          try {
            const data = await apiFetch(
              `/api/search/?q=${encodeURIComponent(q)}`,
            );
            let html = "";
            if (!data.dresses.length && !data.categories.length) {
              html = '<div class="suggest-group-title">NO MATCHES FOUND</div>';
            } else {
              if (data.categories.length) {
                html += '<div class="suggest-group-title">CATEGORIES</div>';
                html += data.categories
                  .map(
                    (c) =>
                      `<a href="${escapeHtml(c.url)}" class="suggest-item"><strong>${escapeHtml(c.name)}</strong></a>`,
                  )
                  .join("");
              }
              if (data.dresses.length) {
                html += '<div class="suggest-group-title">DRESSES</div>';
                html += data.dresses
                  .map(
                    (d) =>
                      `<a href="${escapeHtml(d.url)}" class="suggest-item"><img src="${escapeHtml(d.image)}" alt="" /><div><strong>${escapeHtml(d.name)}</strong><span>${formatINR(d.price)} ${d.discount ? `(${d.discount}% OFF)` : ""}</span></div></a>`,
                  )
                  .join("");
              }
            }
            searchPanel.innerHTML = html;
            searchPanel.classList.add("is-open");
          } catch (_) {}
        }, 220);
      });
      document.addEventListener("click", (e) => {
        if (!e.target.closest("#search-wrapper"))
          searchPanel.classList.remove("is-open");
        if (
          !e.target.closest("#search-wrapper") &&
          !e.target.closest("#mobile-search-toggle")
        ) {
          header?.classList.remove("is-search-open");
          mobSearchBtn?.setAttribute("aria-expanded", "false");
        }
      });
    }

    // Newsletter
    document
      .getElementById("newsletter-form")
      ?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const inp = document.getElementById("newsletter-email");
        try {
          const res = await apiFetch("/api/newsletter/", {
            method: "POST",
            body: JSON.stringify({ email: inp?.value || "" }),
          });
          showToast(res.message);
          if (inp) inp.value = "";
        } catch (err) {
          showToast(err.message);
        }
      });

    // Chatbot
    const chatLauncher = document.getElementById("zivaah-chat-launcher");
    const chatPanel = document.getElementById("zivaah-chat-panel");
    const chatMessages = document.getElementById("chat-messages");
    const chatInput = document.getElementById("chat-user-input");
    chatLauncher?.addEventListener("click", () => {
      chatPanel?.classList.toggle("is-open");
      if (chatPanel?.classList.contains("is-open")) chatInput?.focus();
    });
    document
      .getElementById("close-chat-panel")
      ?.addEventListener("click", () => chatPanel?.classList.remove("is-open"));

    const appendBubble = (sender, text, products = [], links = []) => {
      if (!chatMessages) return;
      const msg = document.createElement("div");
      msg.className = `chat-msg ${sender === "user" ? "chat-msg-user" : "chat-msg-bot"}`;
      const bubble = document.createElement("div");
      bubble.className = "chat-bubble";
      String(text)
        .split(/(\*\*.*?\*\*)/g)
        .forEach((part) => {
          if (part.startsWith("**") && part.endsWith("**")) {
            const s = document.createElement("strong");
            s.textContent = part.slice(2, -2);
            bubble.appendChild(s);
          } else {
            bubble.appendChild(document.createTextNode(part));
          }
        });
      msg.appendChild(bubble);
      if (products.length) {
        const stack = document.createElement("div");
        stack.className = "chat-products-stack";
        products.forEach((p) => {
          stack.innerHTML += `<a href="${escapeHtml(p.url)}" class="chat-product-card"><img src="${escapeHtml(p.image)}" alt="" /><div><strong>${escapeHtml(p.name)}</strong><span>${formatINR(p.price)}</span></div></a>`;
        });
        msg.appendChild(stack);
      }
      if (links.length) {
        const row = document.createElement("div");
        row.className = "chat-links-row";
        links.forEach((l) => {
          const ext = /^https?:\/\//i.test(l.url || "")
            ? ' target="_blank" rel="noopener noreferrer"'
            : "";
          row.innerHTML += `<a href="${escapeHtml(l.url)}"${ext} class="chat-action-link">${escapeHtml(l.label)}</a>`;
        });
        msg.appendChild(row);
      }
      chatMessages.appendChild(msg);
      chatMessages.scrollTop = chatMessages.scrollHeight;
    };

    const sendChat = async (text) => {
      const t = text.trim();
      if (!t) return;
      appendBubble("user", t);
      if (chatInput) chatInput.value = "";
      const typing = document.createElement("div");
      typing.className = "chat-msg chat-msg-bot";
      typing.innerHTML =
        '<div class="chat-bubble typing-dots"><span></span><span></span><span></span></div>';
      chatMessages?.appendChild(typing);
      try {
        const res = await apiFetch("/api/chatbot/", {
          method: "POST",
          body: JSON.stringify({ message: t }),
        });
        typing.remove();
        appendBubble("bot", res.reply, res.products || [], res.links || []);
      } catch (e) {
        typing.remove();
        appendBubble("bot", "Boutique assistant could not connect right now.");
      }
    };

    document
      .getElementById("chat-input-form")
      ?.addEventListener("submit", (e) => {
        e.preventDefault();
        sendChat(chatInput?.value || "");
      });
    document
      .querySelectorAll("#chat-quick-chips .chat-chip")
      .forEach((chip) => {
        chip.addEventListener("click", () =>
          sendChat(chip.dataset.prompt || chip.textContent),
        );
      });
  }

  async function bootstrapStore() {
    injectSharedShell();
    wireGlobalEvents();
    try {
      const data = await apiFetch("/api/bootstrap/");
      window.ZivaahStoreState.wishlistIds = new Set(data.wishlist_ids || []);
      window.ZivaahStoreState.user = data.user;

      if (data.user) {
        const pendingWish = sessionStorage.getItem("zivaah_pending_wish");
        if (pendingWish) {
          sessionStorage.removeItem("zivaah_pending_wish");
          const pid = Number(pendingWish);
          if (pid && !window.ZivaahStoreState.wishlistIds.has(pid)) {
            try {
              const wRes = await apiFetch("/api/wishlist/toggle/", {
                method: "POST",
                body: JSON.stringify({ dress_id: pid }),
              });
              window.ZivaahStoreState.wishlistIds = new Set(
                wRes.wishlist_ids || [],
              );
              data.wishlist_count = wRes.count;
              showToast(wRes.message);
            } catch (_) {}
          }
        }
      }

      renderBagDrawer(data.bag);

      const wBadge = document.getElementById("header-wishlist-count");
      if (wBadge) {
        wBadge.textContent = data.wishlist_count;
        wBadge.classList.toggle("is-zero", data.wishlist_count === 0);
      }
      const wLink = document.getElementById("header-wishlist-link");
      if (wLink && !data.user) {
        wLink.href = "login.html?next=wishlist.html&reason=wishlist";
      }
      const acctLink = document.getElementById("header-account-link");
      if (acctLink && data.user) {
        acctLink.href = "my-orders.html";
        acctLink.title = `My Orders (${data.user.full_name})`;
      } else if (getToken() && !data.user) {
        setToken("");
      }

      const megaCat = document.getElementById("mega-nav-categories");
      if (megaCat) {
        megaCat.innerHTML =
          "<h4>SHOP BY SILHOUETTE</h4>" +
          (data.nav_categories || [])
            .map(
              (c) =>
                `<a href="shop.html?category=${escapeHtml(c.slug)}">${escapeHtml(c.name)}</a>`,
            )
            .join("");
      }
      const megaCol = document.getElementById("mega-nav-collections");
      if (megaCol) {
        megaCol.innerHTML =
          "<h4>COLLECTIONS</h4>" +
          (data.nav_collections || [])
            .map(
              (col) =>
                `<a href="shop.html?collection=${escapeHtml(col.slug)}">${escapeHtml(col.name)}</a>`,
            )
            .join("");
      }
    } catch (e) {
      console.error("Bootstrap error:", e);
    }
    observeReveals();
    if (window.ZivaahInitPage) window.ZivaahInitPage();
  }

  window.ZivaahUI = {
    redirectToLogin,
    showToast,
    observeReveals,
    renderDressCard,
    renderBagDrawer,
    addToBag,
    applyPromo,
    renderReelCards,
    bindReelCards,
  };

  document.addEventListener("DOMContentLoaded", bootstrapStore);
})();
