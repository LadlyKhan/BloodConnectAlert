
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
    messageBox.className =
      `mx-5 mt-5 p-3 rounded-lg text-sm ${
        isError
          ? "bg-red-50 text-red-700 border border-red-100"
          : "hidden"
      }`;
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function formatDate(value) {
    if (!value) return "Not recorded";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? "Not recorded"
      : date.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric"
        });
  }

  function statusClass(status) {
    const value = String(status || "").toLowerCase();

    if (value === "completed")
      return "bg-emerald-50 text-emerald-700";

    if (value === "scheduled")
      return "bg-amber-50 text-amber-700";

    if (value === "cancelled")
      return "bg-red-50 text-red-700";

    return "bg-slate-100 text-slate-700";
  }

  function renderSummary() {
    const scheduled = donations.filter(
      item => String(item.progress_status || "").toLowerCase() === "scheduled"
    ).length;

    const completed = donations.filter(
      item => String(item.progress_status || "").toLowerCase() === "completed"
    ).length;

    document.getElementById("total-count").textContent = donations.length;
    document.getElementById("scheduled-count").textContent = scheduled;
    document.getElementById("completed-count").textContent = completed;
    document.getElementById("other-count").textContent =
      donations.length - scheduled - completed;
  }

  function renderTable() {
    const query = searchInput.value.trim().toLowerCase();
    const status = statusFilter.value;

    const filtered = donations.filter(item => {
      const searchable = [
        item.donation_code,
        item.donor_name,
        item.blood_group
      ].join(" ").toLowerCase();

      const matchesSearch = searchable.includes(query);

      const matchesStatus =
        status === "all" ||
        String(item.progress_status || "").toLowerCase() === status;

      return matchesSearch && matchesStatus;
    });

    tableBody.innerHTML = "";
    emptyBox.classList.toggle("hidden", filtered.length !== 0);

    if (!filtered.length) return;

    tableBody.innerHTML = filtered.map(item => {
      const progress = item.progress_status || "Unknown";

      return `
        <tr class="hover:bg-slate-50 transition-colors">
          <td class="px-5 py-4 font-semibold text-slate-800">
            ${escapeHTML(item.donation_code || "Not recorded")}
          </td>

          <td class="px-5 py-4">
            <div class="font-semibold text-slate-800">
              ${escapeHTML(item.donor_name || "Donor name unavailable")}
            </div>
            <div class="text-xs text-slate-500 mt-1">
              ${escapeHTML(item.blood_group || "Blood group not recorded")}
            </div>
          </td>

          <td class="px-5 py-4">
            <span class="inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${statusClass(progress)}">
              ${escapeHTML(progress)}
            </span>
          </td>

          <td class="px-5 py-4 text-slate-600">
            ${escapeHTML(item.outcome || "Not recorded")}
          </td>

          <td class="px-5 py-4 text-slate-600">
            ${escapeHTML(formatDate(item.donation_date))}
          </td>

          <td class="px-5 py-4 text-slate-500">
            ${escapeHTML(formatDate(item.created_at))}
          </td>
        </tr>
      `;
    }).join("");
  }

  async function loadDonations() {
    refreshButton.disabled = true;
    refreshButton.innerHTML =
      '<i class="fa-solid fa-spinner fa-spin mr-1"></i> Loading';

    tableBody.innerHTML =
      '<tr><td colspan="6" class="px-5 py-10 text-center text-slate-400">Loading donation records…</td></tr>';

    emptyBox.classList.add("hidden");
    messageBox.classList.add("hidden");

    try {
      const { data: userData, error: userError } =
        await supabaseClient.auth.getUser();

      if (userError || !userData?.user) {
        throw new Error("Your session could not be verified. Please sign in again.");
      }

      const { data: facility, error: facilityError } =
        await supabaseClient
          .from("facilities")
          .select("id")
          .eq("owner_profile_id", userData.user.id)
          .eq("facility_type", "Blood Bank")
          .eq("verification_status", "Approved")
          .maybeSingle();

      if (facilityError || !facility) {
        throw new Error(
          facilityError?.message ||
          "No approved Blood Bank facility was found for this account."
        );
      }

      const { data, error } = await supabaseClient
        .from("donations")
        .select(`
          id,
          donation_code,
          donor_id,
          progress_status,
          outcome,
          donation_date,
          created_at
        `)
        .eq("facility_id", facility.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const records = data || [];

      const donorIds = [...new Set(records.map(item => item.donor_id).filter(Boolean))];

      let donorMap = {};

      if (donorIds.length) {
        const { data: donorData, error: donorError } = await supabaseClient
          .from("donors")
          .select("id, profile_id, blood_group")
          .in("id", donorIds);

        if (donorError) throw donorError;

        const profileIds = [
          ...new Set((donorData || []).map(item => item.profile_id).filter(Boolean))
        ];

        let profileMap = {};

        if (profileIds.length) {
          const { data: profiles, error: profileError } = await supabaseClient
            .from("profiles")
            .select("id, full_name")
            .in("id", profileIds);

          if (profileError) throw profileError;

          profileMap = Object.fromEntries(
            (profiles || []).map(profile => [profile.id, profile.full_name])
          );
        }

        donorMap = Object.fromEntries(
          (donorData || []).map(donor => [
            donor.id,
            {
              donor_name: profileMap[donor.profile_id] || null,
              blood_group: donor.blood_group || null
            }
          ])
        );
      }

      donations = records.map(item => ({
        ...item,
        donor_name: donorMap[item.donor_id]?.donor_name || null,
        blood_group: donorMap[item.donor_id]?.blood_group || null
      }));

      renderSummary();
      renderTable();

    } catch (error) {
      console.error("Donation records loading failed:", error);
      donations = [];
      renderSummary();
      tableBody.innerHTML = "";
      showMessage(error.message || "Could not load donation records.", true);

    } finally {
      refreshButton.disabled = false;
      refreshButton.innerHTML =
        '<i class="fa-solid fa-rotate mr-1"></i> Refresh';
    }
  }

  searchInput.addEventListener("input", renderTable);
  statusFilter.addEventListener("change", renderTable);
  refreshButton.addEventListener("click", loadDonations);

  loadDonations();
})();
