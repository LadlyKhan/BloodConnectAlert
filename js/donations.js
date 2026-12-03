(() => {
  const tableBody = document.getElementById("donation-table-body");
  const messageBox = document.getElementById("donation-message");
  const emptyBox = document.getElementById("donation-empty");
  const searchInput = document.getElementById("donation-search");
  const statusFilter = document.getElementById("status-filter");
  const refreshButton = document.getElementById("refresh-donations");

  let donations = [];

  function showMessage(message, isError = false) {
    messageBox.textContent = message;
    messageBox.className = `mx-5 mt-5 p-3 rounded-lg text-sm ${isError ? "bg-red-50 text-red-700 border border-red-100" : "bg-emerald-50 text-emerald-700 border border-emerald-100"}`;
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function formatDate(value) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
  }

  function statusClass(status) {
    const value = String(status || "").toLowerCase();
    if (value === "completed") return "bg-emerald-50 text-emerald-700";
    if (value === "scheduled") return "bg-amber-50 text-amber-700";
    if (value === "cancelled") return "bg-red-50 text-red-700";
    return "bg-slate-100 text-slate-700";
  }

  function renderSummary() {
    const scheduled = donations.filter(item => String(item.progress_status || "").toLowerCase() === "scheduled").length;
    const completed = donations.filter(item => String(item.progress_status || "").toLowerCase() === "completed").length;
    document.getElementById("total-count").textContent = donations.length;
    document.getElementById("scheduled-count").textContent = scheduled;
    document.getElementById("completed-count").textContent = completed;
    document.getElementById("other-count").textContent = donations.length - scheduled - completed;
  }

  function renderTable() {
    const query = searchInput.value.trim().toLowerCase();
    const status = statusFilter.value;
    const filtered = donations.filter(item => {
      const searchable = `${item.donation_code || ""} ${item.donor_id || ""}`.toLowerCase();
      const matchesSearch = searchable.includes(query);
      const matchesStatus = status === "all" || String(item.progress_status || "").toLowerCase() === status;
      return matchesSearch && matchesStatus;
    });

    tableBody.innerHTML = "";
    emptyBox.classList.toggle("hidden", filtered.length !== 0);

    if (!filtered.length) return;

    tableBody.innerHTML = filtered.map(item => {
      const donorId = item.donor_id ? String(item.donor_id) : "";
      const donorRef = donorId ? `${donorId.slice(0, 8)}…` : "—";
      const progress = item.progress_status || "Unknown";
      return `
        <tr class="hover:bg-slate-50">
          <td class="px-5 py-4 font-semibold text-slate-800">${escapeHTML(item.donation_code || "—")}</td>
          <td class="px-5 py-4 text-slate-600" title="${escapeHTML(donorId)}">${escapeHTML(donorRef)}</td>
          <td class="px-5 py-4"><span class="inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${statusClass(progress)}">${escapeHTML(progress)}</span></td>
          <td class="px-5 py-4 text-slate-600">${escapeHTML(item.outcome || "—")}</td>
          <td class="px-5 py-4 text-slate-600">${escapeHTML(formatDate(item.donation_date))}</td>
          <td class="px-5 py-4 text-slate-500">${escapeHTML(formatDate(item.created_at))}</td>
        </tr>`;
    }).join("");
  }

  async function loadDonations() {
    tableBody.innerHTML = '<tr><td colspan="6" class="px-5 py-10 text-center text-slate-400">Loading donation records…</td></tr>';
    emptyBox.classList.add("hidden");
    messageBox.classList.add("hidden");

    const { data: userData, error: userError } = await supabaseClient.auth.getUser();
    if (userError || !userData?.user) {
      showMessage("Your session could not be verified. Please sign in again.", true);
      tableBody.innerHTML = "";
      return;
    }

    const { data: facility, error: facilityError } = await supabaseClient
      .from("facilities")
      .select("id")
      .eq("owner_profile_id", userData.user.id)
      .eq("facility_type", "Blood Bank")
      .eq("verification_status", "Approved")
      .maybeSingle();

    if (facilityError || !facility) {
      console.error("Blood Bank facility lookup failed:", facilityError);
      showMessage(facilityError?.message || "No approved Blood Bank facility was found for this account.", true);
      tableBody.innerHTML = "";
      return;
    }

    const { data, error } = await supabaseClient
      .from("donations")
      .select("id, donation_code, donor_id, progress_status, outcome, donation_date, created_at")
      .eq("facility_id", facility.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Donation records loading failed:", error);
      showMessage("Could not load donation records: " + error.message, true);
      tableBody.innerHTML = "";
      return;
    }

    donations = data || [];
    renderSummary();
    renderTable();
    if (!donations.length) showMessage("The page is connected. No donation records have been recorded for this facility yet.");
  }

  searchInput.addEventListener("input", renderTable);
  statusFilter.addEventListener("change", renderTable);
  refreshButton.addEventListener("click", loadDonations);

  loadDonations();
})();
