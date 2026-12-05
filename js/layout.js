/* BloodConnect Alert: shared page shell (header, mobile tab bar).
   Usage on any page, after the Tailwind scripts:
     <script src="js/layout.js"></script>
     <script>BC.renderShell({ role: "donor", page: "donor-home", userName: "Tanvir Ahmed" });</script>
   Links follow the approved navigation (Day 1 handoff, section 6) and page map (section 5).
   Pages that do not exist yet will show "not found" until they are built. */
(function () {
  window.BC = window.BC || {};

  // Each link: [page key, label, Font Awesome icon]. A key may end in #section.
  const NAV = {
   donor: {
  home: "donor-home",
  main: [
    ["donor-home", "Home", "fa-house"],
    ["donor-home#alerts", "Alerts", "fa-bell"],
    ["donor-profile", "Profile", "fa-user"],
    ["donor-history", "History", "fa-clock-rotate-left"]
  ]
},
    requester: { home: "requester-home", main: [
      ["requester-home", "Home", "fa-house"], ["request-new", "New request", "fa-circle-plus"],
      ["requester-home#my", "My requests", "fa-list"]] },
    
verifier: {
  home: "verifier-home",
  main: [
    ["verifier-home#queue", "Queue", "fa-inbox"],
    ["verifier-home#active", "Active Requests", "fa-list-check"],
    ["verifier-home#history", "Request History", "fa-clock-rotate-left"],
    ["verifier-home#matching", "Matching", "fa-users"],
    ["verifier-home#dashboard", "Dashboard", "fa-chart-column"]
  ]
},

    
hospital: { home: "hospital-home", main: [
  ["hospital-home", "Home", "fa-house"],
  ["hospital-home#stock-search", "Stock Search", "fa-magnifying-glass"],
  ["hospital-home#inquiries", "Inquiries", "fa-comments"]
] },

blood_bank: {
  home: "bank-home",
  main: [
    ["bank-home", "Home", "fa-house"],
    ["donations", "Donations", "fa-droplet"],
    ["inventory", "Inventory", "fa-box-archive"],
    ["inquiry-inbox", "Inquiries", "fa-envelope-open-text"]
  ],
  more: [
    ["thresholds", "Thresholds", "fa-sliders"],
    ["shortage-dashboard", "Shortage Dashboard", "fa-chart-column"]
  ]
},
    
admin: {
  home: "admin-home",
  main: [
    ["admin-home#overview", "Home", "fa-house"],
    ["admin-home#users", "Users", "fa-users"],
    ["admin-home#facilities", "Facilities", "fa-hospital"],
    ["admin-home#audit", "Audit", "fa-clipboard-list"]
  ]
},

  };
  const ROLE_LABEL = { donor: "Donor", requester: "Requester", verifier: "Verifier",
hospital: "Hospital", blood_bank: "Blood Bank", admin: "Admin" };
  const href = (key) => key.includes("#") ? key.replace("#", ".html#") : key + ".html";
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const initials = (name) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  const RING = "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-800 focus-visible:ring-offset-1";

  BC.renderShell = function (opts) {
    const role = opts.role, cfg = NAV[role], page = opts.page || "";
    const userName = opts.userName || "Demo User";
    const homeHref = cfg ? href(cfg.home) : "index.html";
    const main = cfg ? cfg.main : [];
    const more = (cfg && cfg.more) || [];

    const deskLink = ([key, label, icon]) => {
      const [basePage, section] = key.split("#");
      const active = basePage === page &&
        (!section ||
         window.location.hash === "#" + section ||
         (!window.location.hash && section === "overview"));
      // Keep the Verifier's five desktop links compact without changing other roles.
      const compact = role === "verifier";
      const sizing = compact ? "px-2 py-1.5 text-xs gap-1 whitespace-nowrap" : "px-3 py-2 text-sm gap-1.5";
      return `<a href="${href(key)}" ${active ? 'aria-current="page"' : ""} class="${sizing} rounded-lg font-medium flex items-center transition-all ${RING} ${active ? "text-brand-800 bg-brand-50" : "text-slate-700 hover:bg-slate-100"}"><i class="fa-solid ${icon} text-xs" aria-hidden="true"></i>${esc(label)}</a>`;
    };
    const menuLink = ([key, label, icon]) => {
const [basePage, section] = key.split("#");

const active = basePage === page &&
  (!section ||
   window.location.hash === "#" + section ||
   (!window.location.hash && section === "overview"));      return `<a href="${href(key)}" ${active ? 'aria-current="page"' : ""} class="flex items-center gap-2 px-4 py-2.5 text-sm ${active ? "text-brand-800 bg-brand-50 font-semibold" : "text-slate-700 hover:bg-slate-50"} ${RING}"><i class="fa-solid ${icon} w-4 text-center" aria-hidden="true"></i>${esc(label)}</a>`;
    };
    const tabLink = ([key, label, icon]) => {
      const [basePage, section] = key.split("#");
      const active = basePage === page &&
        (!section ||
         window.location.hash === "#" + section ||
         (!window.location.hash && section === "overview"));

      // Short labels and smaller touch tabs keep the Verifier's five-item
      // mobile navigation tidy on narrow screens. Other roles are unchanged.
      const compact = role === "verifier";
      const mobileLabels = {
        "Active Requests": "Active",
        "Request History": "History",
        "Dashboard": "Overview"
      };
      const displayLabel = compact ? (mobileLabels[label] || label) : label;
      const sizing = compact
        ? "gap-0 py-1.5 min-h-[48px] text-[10px] leading-tight"
        : "gap-0.5 py-2 min-h-[56px] text-[11px]";
      const iconSize = compact ? "text-base" : "text-lg";
      return `<a href="${href(key)}" ${active ? 'aria-current="page"' : ""} class="flex flex-col items-center justify-center ${sizing} font-medium ${active ? "text-brand-800" : "text-slate-500"} ${RING}"><i class="fa-solid ${icon} ${iconSize}" aria-hidden="true"></i><span class="max-w-full truncate text-center">${esc(displayLabel)}</span></a>`;
    };

    const moreDesktop = more.length ? `
      <div class="relative">
        <button type="button" id="bc-more-btn" aria-expanded="false" aria-controls="bc-more-menu" class="px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 flex items-center gap-1.5 transition-all ${RING}">
          <i class="fa-solid fa-ellipsis text-xs" aria-hidden="true"></i>More<i class="fa-solid fa-chevron-down text-[10px]" aria-hidden="true"></i></button>
        <div id="bc-more-menu" hidden class="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-xl border border-slate-100 py-2 z-50">${more.map(menuLink).join("")}</div>
      </div>` : "";

    const moreMobile = more.length ? `
      <button type="button" id="bc-more-btn-m" aria-expanded="false" aria-controls="bc-more-sheet" class="flex flex-col items-center justify-center gap-0.5 py-2 min-h-[56px] text-[11px] font-medium text-slate-500 ${RING}">
        <i class="fa-solid fa-ellipsis text-lg" aria-hidden="true"></i><span>More</span></button>` : "";
    const sheet = more.length ? `
      <div id="bc-more-sheet" hidden class="lg:hidden fixed bottom-[57px] right-2 w-56 bg-white rounded-xl shadow-xl border border-slate-100 py-2 z-50">${more.map(menuLink).join("")}</div>` : "";



    const publicLinks = [["index.html#how-it-works", "How it works"], ["index.html#roles", "Who it is for"]];
    const navHtml = cfg ? main.map(deskLink).join("") + moreDesktop
      : publicLinks.map(([h, l]) => `<a href="${h}" class="px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 transition-all ${RING}">${l}</a>`).join("");
    const rightHtml = cfg ? `
              <button type="button" aria-label="Notifications" class="relative w-10 h-10 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 flex items-center justify-center ${RING}"><i class="fa-regular fa-bell" aria-hidden="true"></i></button>
              <div class="flex items-center gap-2.5 pl-3 border-l border-slate-200">
                <div class="w-9 h-9 rounded-full bg-brand-100 text-brand-800 text-sm font-bold flex items-center justify-center" aria-hidden="true">${esc(initials(userName))}</div>
                <div class="hidden md:block leading-tight"><div class="text-sm font-semibold text-slate-900" id="bc-user-name"></div><div class="text-xs text-slate-500">${esc(ROLE_LABEL[role])}</div></div>
              </div>
              <button type="button" onclick="window.BCSession && BCSession.signOut()" aria-label="Sign out" class="h-10 px-3 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-sm font-medium flex items-center gap-2 ${RING}"><i class="fa-solid fa-arrow-right-from-bracket" aria-hidden="true"></i><span class="hidden sm:inline">Sign out</span></button>` : `
              <a href="login.html" class="px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 transition-all ${RING}">Log in</a>
              <a href="auth.html" class="bg-brand-800 hover:bg-brand-900 text-white font-medium text-sm px-4 py-2.5 rounded-lg shadow-sm hover:shadow transition-all ${RING}">Register</a>`;

    const header = `
      <header class="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-sm">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="flex justify-between h-16">
            <a href="${homeHref}" class="flex items-center gap-2.5 group ${RING} rounded-lg" aria-label="BloodConnect Alert home">
              <div class="w-10 h-10 rounded-xl bg-brand-800 text-white flex items-center justify-center shadow-md shadow-brand-800/20 group-hover:bg-brand-900 transition-colors"><i class="fa-solid fa-heart-pulse text-xl" aria-hidden="true"></i></div>
              <div><span class="text-xl font-bold font-heading text-slate-900 leading-none block">BloodConnect<span class="text-brand-800">Alert</span></span>
                <span class="hidden sm:block text-[10px] text-slate-500 font-medium tracking-wide uppercase">Emergency Coordination</span></div>
            </a>
            <nav class="hidden lg:flex items-center space-x-1" aria-label="Main navigation">${navHtml}</nav>
            <div class="flex items-center gap-3">${rightHtml}
            </div>
          </div>
        </div>
      </header>`;

    const tabbar = main.length ? `
      <nav class="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 shadow-[0_-1px_4px_rgba(15,23,42,0.06)]" aria-label="Main navigation">
        <div class="grid" style="grid-template-columns: repeat(${main.length + (more.length ? 1 : 0)}, minmax(0, 1fr))">${main.map(tabLink).join("")}${moreMobile}</div>
      </nav>${sheet}` : "";

    const skip = '<a href="#main" class="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:rounded-lg focus:shadow">Skip to main content</a>';
    document.body.insertAdjacentHTML("afterbegin", skip + header);
    document.body.insertAdjacentHTML("beforeend", tabbar);
    const un = document.getElementById("bc-user-name"); if (un) un.textContent = userName;   // safe: no HTML injection
    if (main.length) document.body.classList.add("pb-20", "lg:pb-0"); // room for the tab bar

    // "More" menus: open/close, Escape, click outside
    [["bc-more-btn", "bc-more-menu"], ["bc-more-btn-m", "bc-more-sheet"]].forEach(([b, m]) => {
      const btn = document.getElementById(b), menu = document.getElementById(m);
      if (!btn || !menu) return;
      const close = () => { menu.hidden = true; btn.setAttribute("aria-expanded", "false"); };
      btn.addEventListener("click", (e) => { e.stopPropagation(); const open = menu.hidden; menu.hidden = !open; btn.setAttribute("aria-expanded", String(open)); });
      document.addEventListener("click", close);
      document.addEventListener("keydown", (e) => { if (e.key === "Escape") { close(); btn.focus(); } });
    });
  };
})();