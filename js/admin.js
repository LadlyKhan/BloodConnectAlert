/* BloodConnect Alert — Admin console
   Read-only dashboard. All values come from Supabase; errors are shown honestly. */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const state = { users: [], facilities: [] };
  const client = window.supabaseClient;

  const formatDate = (value) => {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return new Intl.DateTimeFormat("en-BD", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Dhaka"
    }).format(date);
  };

  const safe = (value, fallback = "—") =>
    value === null || value === undefined || value === "" ? fallback : String(value);

  function setMessage(id, message, type = "info") {
    const el = $(id);
    if (!el) return;
    el.textContent = message;
    el.className = "px-5 pt-4 text-sm sm:px-6 " +
      (type === "error" ? "text-red-700" : "text-slate-500");
    el.classList.remove("hidden");
  }

  function clearMessage(id) {
    const el = $(id);
    if (el) el.classList.add("hidden");
  }

  function showGlobalMessage(message, isError = false) {
    const el = $("admin-global-message");
    el.textContent = message;
    el.className = "mb-6 rounded-2xl border p-4 text-sm " +
      (isError
        ? "border-amber-200 bg-amber-50 text-amber-900"
        : "border-blue-200 bg-blue-50 text-blue-900");
    el.classList.remove("hidden");
  }

  function makeCell(value, className = "") {
    const td = document.createElement("td");
    td.textContent = safe(value);
    if (className) td.className = className;
    return td;
  }

  function makeBadge(value) {
    const span = document.createElement("span");
    span.className = "status-pill";
    span.textContent = safe(value, "Unknown");
    const normalized = String(value || "").toLowerCase();
    if (["active", "approved", "completed"].includes(normalized)) {
      span.classList.add("bg-emerald-50", "text-emerald-700");
    } else if (["pending"].includes(normalized)) {
      span.classList.add("bg-amber-50", "text-amber-700");
    } else if (["suspended", "rejected", "cancelled"].includes(normalized)) {
      span.classList.add("bg-red-50", "text-red-700");
    } else {
      span.classList.add("bg-slate-100", "text-slate-600");
    }
    return span;
  }

  function showTableState(bodyId, columns, message, isError = false) {
    const body = $(bodyId);
    body.replaceChildren();
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = columns;
    cell.className = "py-9 text-center text-sm " + (isError ? "text-red-600" : "text-slate-400");
    cell.textContent = message;
    row.appendChild(cell);
    body.appendChild(row);
  }

  async function loadMetric(table, elementId, extraFilter) {
    const element = $(elementId);
    element.textContent = "…";
    let query = client.from(table).select("id", { count: "exact", head: true });
    if (extraFilter) query = extraFilter(query);
    const { count, error } = await query;
    if (error) {
      element.textContent = "—";
      return error;
    }
    element.textContent = String(count ?? 0);
    return null;
  }

  async function loadSummary() {
    const jobs = [
      loadMetric("profiles", "metric-users"),
      loadMetric("facilities", "metric-facilities"),
      loadMetric("blood_requests", "metric-requests"),
      loadMetric("audit_log", "metric-audit")
    ];
    const results = await Promise.all(jobs);
    if (results.some(Boolean)) {
      showGlobalMessage(
        "Some summary counts could not be read. Check the Admin SELECT permissions in Supabase Row Level Security; unavailable values are shown as dashes.",
        true
      );
    }
  }

  async function loadUsers() {
    clearMessage("users-message");
    showTableState("users-body", 4, "Loading users…");
    const { data, error } = await client
      .from("profiles")
      .select("id, full_name, role, account_status, created_at")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      state.users = [];
      showTableState("users-body", 4, "User records are not accessible with the current database permissions.", true);
      setMessage("users-message", "Supabase says: " + error.message, "error");
      return;
    }

    state.users = data || [];
    renderUsers(state.users);
  }

  function renderUsers(rows) {
    const body = $("users-body");
    body.replaceChildren();
    if (!rows.length) {
      showTableState("users-body", 4, "No user records are available.");
      return;
    }

    rows.forEach((user) => {
      const tr = document.createElement("tr");
      const nameCell = document.createElement("td");
      const name = document.createElement("div");
      name.className = "font-semibold text-slate-800";
      name.textContent = safe(user.full_name, "Unnamed user");
      const id = document.createElement("div");
      id.className = "mt-1 text-xs text-slate-400";
      id.textContent = String(user.id || "").slice(0, 8);
      nameCell.append(name, id);
      tr.appendChild(nameCell);
      tr.appendChild(makeCell(user.role));
      const statusCell = document.createElement("td");
      statusCell.appendChild(makeBadge(user.account_status));
      tr.appendChild(statusCell);
      tr.appendChild(makeCell(formatDate(user.created_at)));
      body.appendChild(tr);
    });
  }

  async function loadFacilities() {
    clearMessage("facilities-message");
    showTableState("facilities-body", 4, "Loading facilities…");
    const { data, error } = await client
      .from("facilities")
      .select("id, name, facility_type, address, verification_status, created_at")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      state.facilities = [];
      showTableState("facilities-body", 4, "Facility records are not accessible with the current database permissions.", true);
      setMessage("facilities-message", "Supabase says: " + error.message, "error");
      return;
    }

    state.facilities = data || [];
    renderFacilities(state.facilities);
  }

  function renderFacilities(rows) {
    const body = $("facilities-body");
    body.replaceChildren();
    if (!rows.length) {
      showTableState("facilities-body", 4, "No facility records are available.");
      return;
    }

    rows.forEach((facility) => {
      const tr = document.createElement("tr");
      const nameCell = document.createElement("td");
      const name = document.createElement("div");
      name.className = "font-semibold text-slate-800";
      name.textContent = safe(facility.name, "Unnamed facility");
      const id = document.createElement("div");
      id.className = "mt-1 text-xs text-slate-400";
      id.textContent = String(facility.id || "").slice(0, 8);
      nameCell.append(name, id);
      tr.appendChild(nameCell);
      tr.appendChild(makeCell(facility.facility_type));
      tr.appendChild(makeCell(facility.address));
      const statusCell = document.createElement("td");
      statusCell.appendChild(makeBadge(facility.verification_status));
      tr.appendChild(statusCell);
      body.appendChild(tr);
    });
  }

  async function loadAudit() {
    clearMessage("audit-message");
    showTableState("audit-body", 5, "Loading audit activity…");
    const { data, error } = await client
      .from("audit_log")
      .select("id, actor_id, action, record_type, record_id, change_summary, reason, created_at")
      .order("created_at", { ascending: false })
      .limit(10);

    if (error) {
      showTableState("audit-body", 5, "Audit records are not accessible with the current database permissions.", true);
      setMessage("audit-message", "Supabase says: " + error.message, "error");
      return;
    }

    const body = $("audit-body");
    body.replaceChildren();
    if (!data || !data.length) {
      showTableState("audit-body", 5, "No audit entries have been recorded yet.");
      return;
    }

    data.forEach((entry) => {
      const tr = document.createElement("tr");
      tr.appendChild(makeCell(formatDate(entry.created_at)));
      tr.appendChild(makeCell(entry.action, "font-semibold text-slate-800"));
      tr.appendChild(makeCell(entry.record_type));
      tr.appendChild(makeCell(entry.change_summary || entry.reason));
      tr.appendChild(makeCell(entry.record_id ? String(entry.record_id).slice(0, 8) : "—", "font-mono text-xs"));
      body.appendChild(tr);
    });
  }

  function bindSearch() {
    $("user-search").addEventListener("input", (event) => {
      const term = event.target.value.trim().toLowerCase();
      renderUsers(state.users.filter((user) =>
        [user.full_name, user.role, user.account_status]
          .some((value) => String(value || "").toLowerCase().includes(term))
      ));
    });

    $("facility-search").addEventListener("input", (event) => {
      const term = event.target.value.trim().toLowerCase();
      renderFacilities(state.facilities.filter((facility) =>
        [facility.name, facility.facility_type, facility.address, facility.verification_status]
          .some((value) => String(value || "").toLowerCase().includes(term))
      ));
    });
  }

  async function refreshAll() {
    $("admin-refresh").disabled = true;
    $("admin-refresh").innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Refreshing…';
    try {
      await Promise.all([loadSummary(), loadUsers(), loadFacilities(), loadAudit()]);
    } catch (error) {
      console.error("Admin dashboard loading failed:", error);
      showGlobalMessage("The Admin dashboard could not finish loading: " + error.message, true);
    } finally {
      $("admin-refresh").disabled = false;
      $("admin-refresh").innerHTML = '<i class="fa-solid fa-rotate-right"></i> Refresh data';
    }
  }

  async function start() {
    if (!client) {
      showGlobalMessage("Supabase client was not initialized. Check js/supabase-client.js.", true);
      return;
    }

    const profile = await window.BCBoot.start({
      protect: true,
      roles: ["admin"],
      page: "admin-home"
    });

    if (!profile) return;

    bindSearch();
    $("admin-refresh").addEventListener("click", refreshAll);
    await refreshAll();
  }

  document.addEventListener("DOMContentLoaded", start);
})();
