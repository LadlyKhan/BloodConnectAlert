(async () => {
  const profile = await BCBoot.start({ protect: true, roles: ["blood_bank"], page: "donations" });
  if (!profile) return;

  const tableBody = document.getElementById("donation-table-body");
  const messageBox = document.getElementById("donation-message");
  const emptyBox = document.getElementById("donation-empty");
  const searchInput = document.getElementById("donation-search");
  const statusFilter = document.getElementById("status-filter");
  const refreshButton = document.getElementById("refresh-donations");
  const donorSelect = document.getElementById("donation-donor");
  const recordForm = document.getElementById("record-donation-form");
  const recordButton = document.getElementById("create-donation-button");
  const recordMessage = document.getElementById("record-donation-message");

  let donations = [];
  let donorDirectory = [];
  let facilityId = null;

  function showMessage(message, isError = false) {
    messageBox.textContent = message;
    messageBox.className = `mx-5 mt-4 rounded-xl px-4 py-3 text-sm ${
      isError ? "bg-red-50 text-red-700 border border-red-100" : "bg-green-50 text-green-700 border border-green-100"
    }`;
  }

  function showRecordMessage(message, isError = false) {
    recordMessage.textContent = message;
    recordMessage.className = "text-sm " + (isError ? "text-red-700" : "text-green-700");
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function formatDate(value) {
    if (!value) return "Not recorded";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Not recorded" : date.toLocaleString("en-BD", {
      day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
    });
  }

  function statusClass(status) {
    const value = String(status || "").toLowerCase();
    if (["completed", "approved"].includes(value)) return "bg-emerald-50 text-emerald-700";
    if (["scheduled", "screening pending", "tests pending", "staff review"].includes(value)) return "bg-amber-50 text-amber-700";
    if (["rejected", "cancelled"].includes(value)) return "bg-red-50 text-red-700";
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

  function openReviewDialog(donation) {
    const backdrop = document.createElement("div");
    backdrop.className = "fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4";
    const panel = document.createElement("div");
    panel.className = "w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl";
    panel.innerHTML = `
      <div class="mb-4 flex items-start justify-between gap-4">
        <div><h2 class="text-lg font-bold text-slate-900">Record staff decision</h2>
        <p class="mt-1 text-sm text-slate-500">Donation ${escapeHTML(donation.donation_code)}</p></div>
        <button type="button" data-close class="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100" aria-label="Close">✕</button>
      </div>
      <p class="mb-4 rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs text-blue-800">Only authorized facility staff should enter the decision made through the facility's own screening process. This application does not interpret tests or determine donor fitness.</p>
      <form id="donation-review-form" class="space-y-4">
        <div><label class="mb-1 block text-sm font-semibold text-slate-700" for="review-decision">Staff decision</label>
          <select id="review-decision" required class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"><option value="">Choose decision</option><option value="Approved">Approved for inventory</option><option value="Rejected">Rejected / not suitable</option></select>
        </div>
        <div id="unit-fields" class="hidden space-y-3 rounded-xl border border-slate-200 p-4">
          <div><label class="mb-1 block text-sm font-semibold text-slate-700" for="unit-code">Blood unit ID</label><input id="unit-code" maxlength="40" class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" placeholder="Example: UNIT-2026-001"></div>
          <div><label class="mb-1 block text-sm font-semibold text-slate-700" for="unit-expiry">Expiry date recorded by facility (optional)</label><input id="unit-expiry" type="date" class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"></div>
        </div>
        <div><label class="mb-1 block text-sm font-semibold text-slate-700" for="review-reason">Decision note / reason</label><textarea id="review-reason" required maxlength="250" rows="3" class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" placeholder="Enter the staff-recorded outcome (max 250 characters)"></textarea></div>
        <p id="review-message" class="hidden text-sm text-red-700" role="alert"></p>
        <div class="flex flex-wrap justify-end gap-2"><button type="button" data-close class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button><button id="save-review" type="submit" class="rounded-lg bg-brand-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Save decision</button></div>
      </form>`;
    backdrop.appendChild(panel);
    document.body.appendChild(backdrop);

    const decision = panel.querySelector("#review-decision");
    const unitFields = panel.querySelector("#unit-fields");
    const unitCode = panel.querySelector("#unit-code");
    decision.addEventListener("change", () => {
      unitFields.classList.toggle("hidden", decision.value !== "Approved");
      unitCode.required = decision.value === "Approved";
    });
    panel.querySelectorAll("[data-close]").forEach(button => button.addEventListener("click", () => backdrop.remove()));
    backdrop.addEventListener("click", event => { if (event.target === backdrop) backdrop.remove(); });

    panel.querySelector("#donation-review-form").addEventListener("submit", async event => {
      event.preventDefault();
      const saveButton = panel.querySelector("#save-review");
      const errorText = panel.querySelector("#review-message");
      const selectedDecision = decision.value;
      const reason = panel.querySelector("#review-reason").value.trim();
      const code = unitCode.value.trim();
      const expiry = panel.querySelector("#unit-expiry").value || null;

      if (!selectedDecision || !reason) {
        errorText.textContent = "Choose a decision and enter the staff-recorded note.";
        errorText.classList.remove("hidden");
        return;
      }
      if (selectedDecision === "Approved" && !code) {
        errorText.textContent = "Enter a unique blood unit ID for an approved unit.";
        errorText.classList.remove("hidden");
        return;
      }

      saveButton.disabled = true;
      saveButton.textContent = "Saving…";
      const { error } = await supabaseClient.rpc("review_blood_donation", {
        p_donation_id: donation.id,
        p_decision: selectedDecision,
        p_reason: reason,
        p_unit_code: selectedDecision === "Approved" ? code : null,
        p_expiry_date: selectedDecision === "Approved" ? expiry : null
      });

      if (error) {
        errorText.textContent = error.message;
        errorText.classList.remove("hidden");
        saveButton.disabled = false;
        saveButton.textContent = "Save decision";
        return;
      }

      backdrop.remove();
      showMessage(selectedDecision === "Approved"
        ? "Staff decision saved. A blood unit was added to inventory."
        : "Staff rejection decision saved. No inventory unit was created.");
      await loadDonations();
    });
  }

  function renderTable() {
    const query = searchInput.value.trim().toLowerCase();
    const status = statusFilter.value;
    const filtered = donations.filter(item => {
      const searchable = [item.donation_code, item.donor_name, item.blood_group].join(" ").toLowerCase();
      return searchable.includes(query) && (status === "all" || String(item.progress_status || "").toLowerCase() === status);
    });

    tableBody.replaceChildren();
    emptyBox.classList.toggle("hidden", filtered.length !== 0);
    if (!filtered.length) return;

    filtered.forEach(item => {
      const row = document.createElement("tr");
      row.className = "hover:bg-slate-50";
      const cells = [
        item.donation_code || "Not recorded",
        (item.donor_name || "Donor name unavailable") + " · " + (item.blood_group || "Blood group unavailable"),
        item.progress_status || "Unknown",
        item.outcome || "Not recorded",
        formatDate(item.donation_date),
        formatDate(item.created_at)
      ];
      cells.forEach((value, index) => {
        const cell = document.createElement("td");
        cell.className = "px-5 py-4 text-sm text-slate-600";
        if (index === 0) cell.classList.add("font-semibold", "text-slate-800");
        if (index === 2) {
          const badge = document.createElement("span");
          badge.className = "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold " + statusClass(value);
          badge.textContent = value;
          cell.appendChild(badge);
        } else {
          cell.textContent = value;
        }
        row.appendChild(cell);
      });

      const actionCell = document.createElement("td");
      actionCell.className = "px-5 py-4";
      if (!["completed", "rejected", "cancelled"].includes(String(item.progress_status || "").toLowerCase())) {
        const reviewButton = document.createElement("button");
        reviewButton.type = "button";
        reviewButton.className = "whitespace-nowrap rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50";
        reviewButton.textContent = "Record staff decision";
        reviewButton.addEventListener("click", () => openReviewDialog(item));
        actionCell.appendChild(reviewButton);
      } else {
        actionCell.textContent = "—";
      }
      row.appendChild(actionCell);
      tableBody.appendChild(row);
    });
  }

  async function loadDonorDirectory() {
    donorSelect.replaceChildren(new Option("Loading registered donors…", ""));
    const { data, error } = await supabaseClient.rpc("get_blood_bank_donor_directory");
    if (error) {
      donorSelect.replaceChildren(new Option("Could not load donors", ""));
      showRecordMessage("Could not load donor list: " + error.message, true);
      return;
    }
    donorDirectory = data || [];
    donorSelect.replaceChildren(new Option("Select a registered donor", ""));
    donorDirectory.forEach(donor => {
      donorSelect.add(new Option(`${donor.full_name} · ${donor.blood_group}`, donor.donor_id));
    });
    if (!donorDirectory.length) {
      donorSelect.add(new Option("No active donor accounts found", ""));
      showRecordMessage("Register a Donor account before recording a donation.", true);
    }
  }

  async function loadDonations() {
    refreshButton.disabled = true;
    refreshButton.textContent = "Loading…";
    tableBody.innerHTML = '<tr><td colspan="7" class="px-5 py-10 text-center text-slate-400">Loading donation records…</td></tr>';
    emptyBox.classList.add("hidden");
    messageBox.classList.add("hidden");

    try {
      const { data: userData, error: userError } = await supabaseClient.auth.getUser();
      if (userError || !userData?.user) throw new Error("Your session could not be verified. Please sign in again.");

      const { data: facility, error: facilityError } = await supabaseClient
        .from("facilities").select("id").eq("owner_profile_id", userData.user.id)
        .eq("facility_type", "Blood Bank").eq("verification_status", "Approved").maybeSingle();
      if (facilityError) throw facilityError;
      if (!facility) throw new Error("No approved Blood Bank facility was found for this account.");
      facilityId = facility.id;

      const { data: records, error } = await supabaseClient.from("donations")
        .select("id, donation_code, donor_id, progress_status, outcome, donation_date, created_at")
        .eq("facility_id", facilityId).order("created_at", { ascending: false });
      if (error) throw error;
      donations = records || [];

      if (!donorDirectory.length) await loadDonorDirectory();
      const donorMap = new Map(donorDirectory.map(donor => [donor.donor_id, donor]));
      donations = donations.map(item => ({
        ...item,
        donor_name: donorMap.get(item.donor_id)?.full_name || null,
        blood_group: donorMap.get(item.donor_id)?.blood_group || null
      }));
      renderSummary();
      renderTable();
      if (!donations.length) showMessage("No donation records yet. Use the form above to record an attended donor.");
    } catch (error) {
      console.error("Donation records loading failed:", error);
      donations = [];
      renderSummary();
      tableBody.replaceChildren();
      showMessage(error.message || "Could not load donation records.", true);
    } finally {
      refreshButton.disabled = false;
      refreshButton.innerHTML = '<i class="fa-solid fa-rotate"></i> Refresh';
    }
  }

  recordForm.addEventListener("submit", async event => {
    event.preventDefault();
    const donorId = donorSelect.value;
    if (!donorId) {
      showRecordMessage("Select a registered donor first.", true);
      return;
    }
    recordButton.disabled = true;
    recordButton.textContent = "Creating…";
    try {
      const dateValue = document.getElementById("donation-date").value;
      const { data, error } = await supabaseClient.rpc("record_blood_donation", {
        p_donor_id: donorId,
        p_donation_date: dateValue ? new Date(dateValue).toISOString() : null
      });
      if (error) throw error;
      showRecordMessage("Donation record created. Next, record the authorized staff decision in the table below.");
      recordForm.reset();
      await loadDonations();
    } catch (error) {
      console.error("Donation record creation failed:", error);
      showRecordMessage(error.message || "Could not create donation record.", true);
    } finally {
      recordButton.disabled = false;
      recordButton.textContent = "Create donation record";
    }
  });

  searchInput.addEventListener("input", renderTable);
  statusFilter.addEventListener("change", renderTable);
  refreshButton.addEventListener("click", loadDonations);

  loadDonations();
})();
