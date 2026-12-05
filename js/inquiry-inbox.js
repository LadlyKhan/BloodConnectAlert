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

function hideInquiryMessage() {
  inquiryMessage.textContent = "";
  inquiryMessage.className = "hidden";
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function formatStatus(status) {
  const normalized = String(status || "Pending").toLowerCase();

  if (normalized === "available") {
    return '<span class="status-badge bg-green-50 text-green-700"><i class="fa-solid fa-circle-check"></i>Available</span>';
  }

  if (normalized === "unavailable") {
    return '<span class="status-badge bg-red-50 text-red-700"><i class="fa-solid fa-circle-xmark"></i>Unavailable</span>';
  }

  return '<span class="status-badge bg-amber-50 text-amber-700"><i class="fa-solid fa-hourglass-half"></i>Pending</span>';
}

function updateInquirySummary(inquiries) {
  document.getElementById("total-count").textContent = inquiries.length;
  document.getElementById("pending-count").textContent =
    inquiries.filter(item => String(item.status).toLowerCase() === "pending").length;
  document.getElementById("available-count").textContent =
    inquiries.filter(item => String(item.status).toLowerCase() === "available").length;
  document.getElementById("unavailable-count").textContent =
    inquiries.filter(item => String(item.status).toLowerCase() === "unavailable").length;
}

function renderInquiries() {
  const searchTerm = inquirySearch.value.trim().toLowerCase();
  const selectedStatus = statusFilter.value;

  const filteredInquiries = allInquiries.filter(inquiry => {
    const status = String(inquiry.status || "pending").toLowerCase();
    const hospitalReference = String(inquiry.hospital_facility_id || "").toLowerCase();
    const bloodGroup = String(inquiry.blood_group || "").toLowerCase();

    const matchesSearch =
      bloodGroup.includes(searchTerm) ||
      hospitalReference.includes(searchTerm);

    const matchesStatus =
      selectedStatus === "all" || status === selectedStatus;

    return matchesSearch && matchesStatus;
  });

  if (filteredInquiries.length === 0) {
    inquiryTableBody.innerHTML = `
      <tr>
        <td colspan="7" class="px-5 py-12 text-center">
          <div class="w-14 h-14 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-4">
            <i class="fa-solid fa-inbox text-2xl"></i>
          </div>
          <h3 class="font-semibold text-slate-800">No inquiries found</h3>
          <p class="text-sm text-slate-500 max-w-md mx-auto mt-2">
            No hospital inquiries match the selected search or status filter.
          </p>
        </td>
      </tr>`;
    return;
  }

  inquiryTableBody.innerHTML = filteredInquiries.map(inquiry => {
    const hospitalId = String(inquiry.hospital_facility_id || "");
    const shortHospitalId = hospitalId ? hospitalId.slice(0, 8) + "…" : "—";

    return `
      <tr class="hover:bg-slate-50 transition-colors">
        <td class="px-5 py-4">
          <span class="text-sm font-semibold text-slate-800" title="${escapeHTML(hospitalId)}">
            ${escapeHTML(shortHospitalId)}
          </span>
        </td>
        <td class="px-5 py-4">
          <span class="inline-flex items-center justify-center min-w-11 h-9 px-2 rounded-lg bg-red-50 text-red-800 text-sm font-bold">
            ${escapeHTML(inquiry.blood_group || "—")}
          </span>
        </td>
        <td class="px-5 py-4 text-sm text-slate-700">
          ${escapeHTML(inquiry.quantity)} unit${Number(inquiry.quantity) === 1 ? "" : "s"}
        </td>
        <td class="px-5 py-4">${formatStatus(inquiry.status)}</td>
        <td class="px-5 py-4 text-sm text-slate-600">${escapeHTML(formatDate(inquiry.created_at))}</td>
        <td class="px-5 py-4 text-sm text-slate-600">${escapeHTML(formatDate(inquiry.response_time))}</td>
        <td class="px-5 py-4">
  ${
    String(inquiry.status).toLowerCase() === "pending"
      ? `
        <div class="flex gap-2">
          <button
            type="button"
            data-inquiry-id="${escapeHTML(inquiry.id)}"
            data-response="Available"
            class="px-3 py-2 rounded-lg bg-green-600 text-white text-xs font-semibold hover:bg-green-700">
            Available
          </button>
          <button
            type="button"
            data-inquiry-id="${escapeHTML(inquiry.id)}"
            data-response="Unavailable"
            class="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700">
            Unavailable
          </button>
        </div>
      `
      : '<span class="text-xs text-slate-500">Response recorded</span>'
  }
</td>
        
      </tr>`;
  }).join("");
}

async function loadInquiries() {
  hideInquiryMessage();

  inquiryTableBody.innerHTML = `
    <tr>
      <td colspan="7" class="px-5 py-12 text-center text-sm text-slate-400">
        <i class="fa-solid fa-spinner fa-spin mr-2"></i>
        Loading inquiries...
      </td>
    </tr>`;

  refreshInquiriesButton.disabled = true;
  refreshInquiriesButton.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Loading';

  try {
    const { data: userData, error: userError } = await supabaseClient.auth.getUser();

    if (userError || !userData.user) {
      throw new Error("Your session could not be verified. Please sign in again.");
    }

    const { data: facility, error: facilityError } = await supabaseClient
      .from("facilities")
      .select("id")
      .eq("owner_profile_id", userData.user.id)
      .eq("facility_type", "Blood Bank")
      .eq("verification_status", "Approved")
      .maybeSingle();

    if (facilityError) throw facilityError;

    if (!facility) {
      allInquiries = [];
      updateInquirySummary(allInquiries);
      inquiryTableBody.innerHTML = `
        <tr>
          <td colspan="7" class="px-5 py-12 text-center text-sm text-slate-500">
            No approved Blood Bank facility is linked to this account.
          </td>
        </tr>`;
      showInquiryMessage("Your approved Blood Bank facility could not be found.", true);
      return;
    }

    const { data, error } = await supabaseClient
      .from("inquiries")
      .select("id, hospital_facility_id, blood_group, quantity, status, response_time, created_at")
      .eq("blood_bank_facility_id", facility.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    allInquiries = data || [];
    updateInquirySummary(allInquiries);
    renderInquiries();

    if (allInquiries.length === 0) {
      showInquiryMessage("There are currently no inquiries submitted to your Blood Bank.");
    }
  } catch (error) {
    console.error("Inquiry loading failed:", error);
    allInquiries = [];
    updateInquirySummary(allInquiries);
    inquiryTableBody.innerHTML = `
      <tr>
        <td colspan="7" class="px-5 py-12 text-center text-sm text-red-600">
          Could not load hospital inquiries.
        </td>
      </tr>`;
    showInquiryMessage("Could not load inquiries: " + error.message, true);
  } finally {
    refreshInquiriesButton.disabled = false;
    refreshInquiriesButton.innerHTML = '<i class="fa-solid fa-rotate"></i> Refresh';
  }
}

inquirySearch.addEventListener("input", renderInquiries);
statusFilter.addEventListener("change", renderInquiries);
refreshInquiriesButton.addEventListener("click", loadInquiries);

inquiryTableBody.addEventListener("click", async (event) => {
  const button = event.target.closest(
    "button[data-inquiry-id][data-response]"
  );

  if (!button) return;

  const inquiryId = button.dataset.inquiryId;
  const response = button.dataset.response;

  if (!["Available", "Unavailable"].includes(response)) return;

  button.disabled = true;
  button.textContent = "Saving...";

  try {
    const { error } = await supabaseClient
      .from("inquiries")
      .update({
        status: response,
        response_time: new Date().toISOString()
      })
      .eq("id", inquiryId)
      .eq("status", "Pending");

    if (error) throw error;

    showInquiryMessage(
      "Inquiry successfully marked " + response + "."
    );

    await loadInquiries();

  } catch (error) {
    console.error("Inquiry response failed:", error);
    showInquiryMessage(
      "Could not submit response: " + error.message,
      true
    );
    button.disabled = false;
    button.textContent = response;
  }
});
loadInquiries();
