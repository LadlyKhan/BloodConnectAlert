const inquiryTableBody = document.getElementById("inquiry-table-body");
const inquiryMessage = document.getElementById("inquiry-message");
const inquirySearch = document.getElementById("inquiry-search");
const statusFilter = document.getElementById("status-filter");
const refreshInquiriesButton = document.getElementById("refresh-inquiries");
let allInquiries = [];

function showInquiryMessage(message, isError = false) {
  inquiryMessage.textContent = message;
  inquiryMessage.className = isError
    ? "mx-5 mt-5 px-4 py-3 rounded-lg text-sm bg-red-50 text-red-700 border border-red-200"
    : "mx-5 mt-5 px-4 py-3 rounded-lg text-sm bg-blue-50 text-blue-700 border border-blue-200";
}
function hideInquiryMessage() { inquiryMessage.textContent = ""; inquiryMessage.className = "hidden"; }
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[character]);
}
function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("en-BD", { day:"2-digit", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit" });
}
function formatStatus(status) {
  const normalized = String(status || "Pending").toLowerCase();
  if (normalized === "available") return '<span class="status-badge bg-green-50 text-green-700"><i class="fa-solid fa-circle-check"></i>Available</span>';
  if (normalized === "unavailable") return '<span class="status-badge bg-red-50 text-red-700"><i class="fa-solid fa-circle-xmark"></i>Unavailable</span>';
  return '<span class="status-badge bg-amber-50 text-amber-700"><i class="fa-solid fa-hourglass-half"></i>Pending</span>';
}
function updateInquirySummary(inquiries) {
  document.getElementById("total-count").textContent = inquiries.length;
  document.getElementById("pending-count").textContent = inquiries.filter(item => String(item.status).toLowerCase() === "pending").length;
  document.getElementById("available-count").textContent = inquiries.filter(item => String(item.status).toLowerCase() === "available").length;
  document.getElementById("unavailable-count").textContent = inquiries.filter(item => String(item.status).toLowerCase() === "unavailable").length;
}
function renderInquiries() {
  const searchTerm = inquirySearch.value.trim().toLowerCase();
  const selectedStatus = statusFilter.value;
  const filtered = allInquiries.filter(inquiry => {
    const status = String(inquiry.status || "pending").toLowerCase();
    const reference = String(inquiry.hospital_facility_id || "").toLowerCase();
    const group = String(inquiry.blood_group || "").toLowerCase();
    return (group.includes(searchTerm) || reference.includes(searchTerm)) && (selectedStatus === "all" || status === selectedStatus);
  });

  inquiryTableBody.replaceChildren();
  if (!filtered.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 7;
    cell.className = "px-5 py-12 text-center text-sm text-slate-500";
    cell.textContent = "No inquiries match the selected search or status filter.";
    row.appendChild(cell); inquiryTableBody.appendChild(row); return;
  }

  filtered.forEach(inquiry => {
    const row = document.createElement("tr");
    row.className = "hover:bg-slate-50";
    const values = [
      String(inquiry.hospital_facility_id || "").slice(0, 8) + (inquiry.hospital_facility_id ? "…" : "—"),
      inquiry.blood_group || "—",
      `${inquiry.quantity} unit${Number(inquiry.quantity) === 1 ? "" : "s"}`,
      inquiry.status || "Pending",
      formatDate(inquiry.created_at),
      formatDate(inquiry.response_time)
    ];
    values.forEach((value, index) => {
      const cell = document.createElement("td"); cell.className = "px-5 py-4 text-sm text-slate-600";
      if (index === 3) cell.innerHTML = formatStatus(value);
      else cell.textContent = value;
      row.appendChild(cell);
    });

    const actionCell = document.createElement("td"); actionCell.className = "px-5 py-4";
    if (String(inquiry.status || "Pending").toLowerCase() === "pending") {
      const select = document.createElement("select");
      select.className = "mb-2 w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs";
      select.add(new Option("Choose response", ""));
      select.add(new Option("Available", "Available"));
      select.add(new Option("Unavailable", "Unavailable"));
      const save = document.createElement("button");
      save.type = "button"; save.className = "rounded-lg bg-brand-800 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-900 disabled:opacity-50"; save.textContent = "Save response";
      save.addEventListener("click", async () => {
        if (!select.value) { showInquiryMessage("Choose Available or Unavailable before saving.", true); return; }
        save.disabled = true; save.textContent = "Saving…";
        const { error } = await supabaseClient.rpc("respond_to_hospital_inquiry", { p_inquiry_id: inquiry.id, p_status: select.value });
        if (error) { showInquiryMessage("Could not save response: " + error.message, true); save.disabled = false; save.textContent = "Save response"; return; }
        showInquiryMessage("Hospital inquiry response saved.");
        await loadInquiries();
      });
      actionCell.append(select, save);
    } else {
      actionCell.textContent = "Response recorded";
      actionCell.className += " text-xs text-slate-500";
    }
    row.appendChild(actionCell);
    inquiryTableBody.appendChild(row);
  });
}
async function loadInquiries() {
  hideInquiryMessage();
  inquiryTableBody.innerHTML = '<tr><td colspan="7" class="px-5 py-12 text-center text-sm text-slate-400">Loading inquiries…</td></tr>';
  refreshInquiriesButton.disabled = true;
  try {
    const { data: userData, error: userError } = await supabaseClient.auth.getUser();
    if (userError || !userData.user) throw new Error("Your session could not be verified. Please sign in again.");
    const { data: facility, error: facilityError } = await supabaseClient.from("facilities")
      .select("id").eq("owner_profile_id", userData.user.id).eq("facility_type", "Blood Bank")
      .eq("verification_status", "Approved").maybeSingle();
    if (facilityError) throw facilityError;
    if (!facility) throw new Error("No approved Blood Bank facility is linked to this account.");
    const { data, error } = await supabaseClient.from("inquiries")
      .select("id, hospital_facility_id, blood_group, quantity, status, response_time, created_at")
      .eq("blood_bank_facility_id", facility.id).order("created_at", { ascending: false });
    if (error) throw error;
    allInquiries = data || [];
    updateInquirySummary(allInquiries);
    renderInquiries();
    if (!allInquiries.length) showInquiryMessage("There are currently no inquiries submitted to your Blood Bank.");
  } catch (error) {
    console.error("Inquiry loading failed:", error);
    allInquiries = []; updateInquirySummary(allInquiries);
    inquiryTableBody.innerHTML = `<tr><td colspan="7" class="px-5 py-12 text-center text-sm text-red-600">${escapeHTML(error.message)}</td></tr>`;
    showInquiryMessage("Could not load inquiries: " + error.message, true);
  } finally {
    refreshInquiriesButton.disabled = false;
    refreshInquiriesButton.innerHTML = '<i class="fa-solid fa-rotate"></i> Refresh';
  }
}
inquirySearch.addEventListener("input", renderInquiries);
statusFilter.addEventListener("change", renderInquiries);
refreshInquiriesButton.addEventListener("click", loadInquiries);
loadInquiries();
