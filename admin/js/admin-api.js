/* ==========================================================================
   Zivaah Decoupled Store Admin API & Shared Shell
   ========================================================================== */
(() => {
  "use strict";

  const API_BASE = (window.ZIVAAH_API_BASE || "http://127.0.0.1:8000").replace(
    /\/$/,
    "",
  );
  const STORE_URL = (
    window.ZIVAAH_STORE_URL || "http://127.0.0.1:3000/index.html"
  ).replace(/\/index\.html$/, "");

  function getToken() {
    return localStorage.getItem("zivaah_admin_token") || "";
  }
  function setToken(t) {
    if (t) localStorage.setItem("zivaah_admin_token", t);
    else localStorage.removeItem("zivaah_admin_token");
  }
  function getUser() {
    try {
      return JSON.parse(localStorage.getItem("zivaah_admin_user") || "null");
    } catch {
      return null;
    }
  }
  function setUser(u) {
    if (u) localStorage.setItem("zivaah_admin_user", JSON.stringify(u));
    else localStorage.removeItem("zivaah_admin_user");
  }

  let reauthPromise = null;

  function promptInlineReauth() {
    if (reauthPromise) return reauthPromise;
    reauthPromise = new Promise((resolve, reject) => {
      document.getElementById("zivaah-reauth-modal")?.remove();
      const currentUser = getUser()?.username || "";
      const overlay = document.createElement("div");
      overlay.id = "zivaah-reauth-modal";
      overlay.style.cssText =
        "position:fixed;inset:0;z-index:9999;background:rgba(24,8,13,0.72);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;";
      overlay.innerHTML = `
        <div style="background:#fffdf9;border:1px solid rgba(198,160,82,0.45);border-radius:16px;max-width:420px;width:100%;padding:28px;box-shadow:0 24px 60px rgba(0,0,0,0.35);">
          <span class="eyebrow-burgundy" style="display:block;margin-bottom:6px;">SESSION REFRESH NEEDED</span>
          <h2 style="margin:0 0 8px;font-family:'Cormorant Garamond',serif;font-size:1.7rem;color:#3d0c18;">Re-Verify Admin Sign In</h2>
          <p style="margin:0 0 16px;font-size:0.9rem;line-height:1.5;color:#5a464b;">
            Your server session reset. Sign in below to keep your unsaved form edits and photos and continue saving automatically.
          </p>
          <div id="reauth-error" class="m-alert m-alert-error" style="display:none;margin-bottom:12px;"></div>
          <form id="reauth-form">
            <div class="m-field" style="margin-bottom:12px;">
              <label>Username</label>
              <input type="text" id="reauth-username" required value="${escapeHtml(currentUser)}" placeholder="admin" />
            </div>
            <div class="m-field" style="margin-bottom:18px;">
              <label>Password</label>
              <input type="password" id="reauth-password" required autofocus placeholder="Enter admin password" />
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;">
              <button type="submit" id="reauth-submit" class="btn-burgundy-pill" style="flex:1;">Sign In &amp; Continue</button>
              <button type="button" id="reauth-cancel" class="btn-outline-velvet">Login Page</button>
            </div>
          </form>
        </div>
      `;
      document.body.appendChild(overlay);

      const form = document.getElementById("reauth-form");
      const errBox = document.getElementById("reauth-error");
      const submitBtn = document.getElementById("reauth-submit");
      const pwInput = document.getElementById("reauth-password");
      setTimeout(() => pwInput?.focus(), 30);

      document.getElementById("reauth-cancel")?.addEventListener("click", () => {
        overlay.remove();
        reauthPromise = null;
        setToken("");
        setUser(null);
        window.location.href = "login.html";
        reject(new Error("Session expired"));
      });

      form?.addEventListener("submit", async (e) => {
        e.preventDefault();
        errBox.style.display = "none";
        submitBtn.disabled = true;
        submitBtn.textContent = "Verifying...";
        try {
          const username = document.getElementById("reauth-username").value.trim();
          const password = pwInput.value;
          const res = await fetch(`${API_BASE}/api/manage/login/`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.ok || !data.token) {
            throw new Error(data.message || "Invalid admin credentials.");
          }
          setToken(data.token);
          setUser(data.user || null);
          overlay.remove();
          reauthPromise = null;
          resolve(true);
        } catch (err) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Sign In & Continue";
          errBox.textContent = err.message || "Could not verify login.";
          errBox.style.display = "block";
        }
      });
    });
    return reauthPromise;
  }

  async function adminFetch(path, options = {}) {
    const headers = new Headers(options.headers || {});
    const tok = getToken();
    if (tok) headers.set("Authorization", `Bearer ${tok}`);
    if (
      options.body &&
      !(options.body instanceof FormData) &&
      !headers.has("Content-Type")
    ) {
      headers.set("Content-Type", "application/json");
    }
    let res;
    try {
      res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    } catch (_) {
      throw new Error(
        "Could not reach server. Render free server may be waking up (~30s) or uploaded photos are too large — please try again.",
      );
    }
    const ct = res.headers.get("content-type") || "";
    const data = ct.includes("application/json")
      ? await res.json()
      : await res.text();
    if (res.status === 401 && !path.includes("/login/")) {
      if (!options._reauthRetried && document.body?.dataset?.page !== "login") {
        options.onReauthStart?.();
        await promptInlineReauth();
        options.onReauthSuccess?.();
        return adminFetch(path, { ...options, _reauthRetried: true });
      }
      setToken("");
      setUser(null);
      window.location.href = "login.html";
      throw new Error("Session expired");
    }
    if (!res.ok) {
      const msg =
        (data && typeof data === "object" && data.message) ||
        `Server returned error (${res.status}). Please check your inputs and try again.`;
      throw Object.assign(new Error(msg), { status: res.status, data });
    }
    return data;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatINR(val) {
    return `₹${Math.round(Number(val) || 0).toLocaleString("en-IN")}`;
  }

  function invoiceUrl(orderNumber, download = false) {
    const p = new URLSearchParams({ token: getToken() });
    if (download) p.set("download", "1");
    return `${API_BASE}/api/orders/${encodeURIComponent(orderNumber)}/invoice.pdf?${p.toString()}`;
  }

  function showAlert(msg, type = "success") {
    const box = document.getElementById("manage-alerts");
    if (!box || !msg) return;
    const div = document.createElement("div");
    div.className = `m-alert m-alert-${type}`;
    div.textContent = msg;
    box.innerHTML = "";
    box.appendChild(div);
    if (type === "success") {
      setTimeout(() => div.remove(), 4500);
    }
  }

  function renderShell(activeNav, pageTitle) {
    const mount = document.getElementById("manage-shell-mount");
    if (!mount) return;
    if (!getToken()) {
      window.location.href = "login.html";
      return;
    }
    const user = getUser();
    const contentEl = document.getElementById("manage-page-content");
    const contentHtml = contentEl ? contentEl.innerHTML : "";

    mount.innerHTML = `
      <div class="manage-shell">
        <div class="manage-backdrop" id="manage-backdrop"></div>
        <aside class="manage-sidebar" id="manage-sidebar">
          <div class="manage-brand">
            <button type="button" id="manage-sidebar-close" class="m-sidebar-close mobile-only" aria-label="Close menu">&times;</button>
            <a href="index.html"><img src="images/zivaah-logo-gold.png" alt="Zivaah" /></a>
            <span class="manage-role-badge">STORE ADMIN</span>
          </div>
          <nav class="manage-nav">
            <a href="index.html" class="m-nav-link ${activeNav === "dashboard" ? "is-active" : ""}"><span>◈</span> Dashboard</a>
            <a href="dresses.html" class="m-nav-link ${activeNav === "dresses" ? "is-active" : ""}"><span>❖</span> All Dresses</a>
            <a href="dress-form.html" class="m-nav-link m-nav-sub"><span>＋</span> Add New Dress</a>
            <a href="reels.html" class="m-nav-link ${activeNav === "reels" ? "is-active" : ""}"><span>▶</span> Reels &amp; Shorts</a>
            <a href="reel-form.html" class="m-nav-link m-nav-sub"><span>＋</span> Upload Reel / Video</a>
            <a href="categories.html" class="m-nav-link ${activeNav === "categories" ? "is-active" : ""}"><span>✦</span> Categories &amp; Edits</a>
            <a href="banners.html" class="m-nav-link ${activeNav === "banners" ? "is-active" : ""}"><span>▣</span> Hero Banners</a>
            <a href="orders.html" class="m-nav-link ${activeNav === "orders" ? "is-active" : ""}"><span>✧</span> Customer Orders</a>
            <a href="campaigns.html" class="m-nav-link ${activeNav === "campaigns" ? "is-active" : ""}"><span>✉</span> Offers &amp; Alerts</a>
          </nav>
          <div class="manage-sidebar-footer">
            <a href="${escapeHtml(STORE_URL)}/index.html" target="_blank" class="m-store-btn">View Live Store ↗</a>
            <button type="button" id="m-logout-btn" class="m-logout-btn" style="background:none;border:none;cursor:pointer;">Sign Out (${escapeHtml(user?.username || "admin")})</button>
          </div>
        </aside>
        <div class="manage-main">
          <header class="manage-topbar">
            <div class="manage-top-left">
              <button type="button" id="manage-sidebar-toggle" class="m-burger mobile-only">☰</button>
              <h1 id="m-page-title">${escapeHtml(pageTitle)}</h1>
            </div>
            <div class="manage-top-actions">
              <a href="reel-form.html" class="btn-outline-velvet m-btn-sm">+ Upload Reel</a>
              <a href="dress-form.html" class="btn-gold-shimmer m-btn-sm">+ Add Dress</a>
            </div>
          </header>
          <div class="manage-alerts" id="manage-storage-warning"></div>
          <div class="manage-alerts" id="manage-alerts"></div>
          <div class="manage-content" id="manage-content">${contentHtml}</div>
        </div>
      </div>
    `;
    if (contentEl && contentEl !== document.getElementById("manage-content"))
      contentEl.remove();

    const sidebar = document.getElementById("manage-sidebar");
    const backdrop = document.getElementById("manage-backdrop");
    const toggleSidebar = (open) => {
      sidebar?.classList.toggle("is-open", open);
      backdrop?.classList.toggle("is-open", open);
    };
    document
      .getElementById("manage-sidebar-toggle")
      ?.addEventListener("click", () => {
        toggleSidebar(!sidebar?.classList.contains("is-open"));
      });
    document
      .getElementById("manage-sidebar-close")
      ?.addEventListener("click", () => toggleSidebar(false));
    backdrop?.addEventListener("click", () => toggleSidebar(false));
    sidebar
      ?.querySelectorAll("a")
      .forEach((a) => a.addEventListener("click", () => toggleSidebar(false)));
    document
      .getElementById("m-logout-btn")
      ?.addEventListener("click", async () => {
        await adminFetch("/api/manage/logout/", { method: "POST" }).catch(
          () => {},
        );
        setToken("");
        setUser(null);
        window.location.href = "login.html";
      });

    checkEphemeralStorageWarning();
  }

  let lastWakePing = 0;

  function keepServerAwake() {
    const now = Date.now();
    if (now - lastWakePing < 180000) return;
    lastWakePing = now;
    fetch(`${API_BASE}/health/`, { mode: "cors" }).catch(() => {});
  }

  function checkEphemeralStorageWarning() {
    if (sessionStorage.getItem("zivaah_hide_storage_warn") === "1") return;
    lastWakePing = Date.now();
    fetch(`${API_BASE}/health/`, { mode: "cors" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.storage_status?.ephemeral_warning) return;
        const box = document.getElementById("manage-storage-warning");
        if (!box) return;
        box.innerHTML = `
          <div class="m-alert m-alert-info" style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;background:#fff4e5;border:1px solid #d97706;color:#78350f;">
            <div>
              <strong>Notice — Temporary SQLite Database on Render Free:</strong>
              You can test adding/editing dresses right now, <strong>but</strong> without <code>DATABASE_URL</code> (PostgreSQL) in Render Environment Variables,
              Render resets edited products and uploaded photos back to starter items after ~15 mins idle sleep or deploy.
            </div>
            <button type="button" id="m-dismiss-storage-warn" style="background:none;border:none;font-size:1.1rem;cursor:pointer;color:#78350f;line-height:1;" aria-label="Dismiss">&times;</button>
          </div>
        `;
        document
          .getElementById("m-dismiss-storage-warn")
          ?.addEventListener("click", () => {
            sessionStorage.setItem("zivaah_hide_storage_warn", "1");
            box.innerHTML = "";
          });
      })
      .catch(() => {});
  }

  window.ZivaahAdmin = {
    API_BASE,
    STORE_URL,
    getToken,
    setToken,
    getUser,
    setUser,
    adminFetch,
    escapeHtml,
    formatINR,
    invoiceUrl,
    showAlert,
    keepServerAwake,
    renderShell,
  };
})();
