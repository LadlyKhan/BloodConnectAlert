(async function () {
  const profile = await BCBoot.start({ protect: true, roles: ["hospital"], page: "hospital-home" });
  if (!profile) return;

  const $ = id => document.getElementById(id);
  const stockForm = $("stock-search-form");
  const searchMessage = $("search-message");
  const searchResults = $("search-results");
  const searchResultsContent = $("search-results-content");
  const inquiryForm = $("inquiry-form");
  const bankSelect = $("inquiry-bank");
  const inquiryMessage = $("inquiry-message");
  const inquiryButton = $("inquiry-submit");
  let hospitalFacilityId = null;

  function message(target, text, isError = false) {
    target.textContent = text;
    target.className = "mt-4 rounded-lg border p-4 text-sm " + (isError
      ? "border-red-200 bg-red-50 text-red-700"
      : "border-green-200 bg-green-50 text-green-700");
    target.classList.remove("hidden");
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function formatDate(value) {
    if (!value) return "Not recorded";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Not recorded" : date.toLocaleString("en-BD", {
      day:"2-digit", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit"
    });
  }

  async function loadHospitalFacility() {
    const statusElement = $("facility-status");
    const descriptionElement = $("facility-status-description");
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) throw new Error("Your session has expired. Please sign in again.");

    const { data, error } = await supabaseClient.from("facilities")
      .select("id, name, verification_status")
      .eq("owner_profile_id", user.id).eq("facility_type", "Hospital")
      .order("created_at", { ascending: true }).limit(1).maybeSingle();
    if (error) throw error;
    if (!data) {
      statusElement.textContent = "Not registered";
      descriptionElement.textContent = "Register your hospital facility first.";
      return null;
    }
    hospitalFacilityId = data.id;
    statusElement.textContent = data.verification_status;
    const descriptions = {
      Pending: "Your hospital is awaiting verification.",
      Approved: "Your hospital facility is verified.",
      Rejected: "Your hospital registration was rejected.",
      Suspended: "Your hospital facility is suspended."
    };
    descriptionElement.textContent = descriptions[data.verification_status] || "Facility status retrieved.";
    return data;
  }

  async function loadApprovedBanks() {
    bankSelect.replaceChildren(new Option("Loading approved Blood Banks…", ""));
    const { data, error } = await supabaseClient.rpc("get_approved_blood_banks");
    if (error) {
      bankSelect.replaceChildren(new Option("Could not load Blood Banks", ""));
      message(inquiryMessage, "Could not load approved Blood Banks: " + error.message, true);
      return;
    }
    bankSelect.replaceChildren(new Option("Select a Blood Bank", ""));
    (data || []).forEach(bank => bankSelect.add(new Option(bank.name, bank.id)));
    if (!data || !data.length) bankSelect.add(new Option("No approved Blood Banks available", ""));
  }

  async function loadInquiries() {
    const container = $("inquiry-list");
    if (!hospitalFacilityId) {
      container.textContent = "Register and verify your Hospital facility to view inquiries.";
      return;
    }
    container.textContent = "Loading your inquiries…";
    const { data, error } = await supabaseClient.from("inquiries")
      .select("id, blood_group, quantity, status, response_time, created_at")
      .eq("hospital_facility_id", hospitalFacilityId)
      .order("created_at", { ascending: false });
    if (error) {
      container.textContent = "Could not load inquiry history: " + error.message;
      return;
    }
    container.replaceChildren();
    if (!data || !data.length) {
      container.append(el("p", "font-semibold text-slate-700", "No inquiries yet"));
      container.append(el("p", "mt-2 text-xs text-slate-500", "Your submitted blood availability inquiries will appear here."));
      return;
    }
    container.append(el("p", "mb-4 text-sm font-semibold text-slate-700", `${data.length} inquiry record(s)`));
    data.forEach(item => {
      const card = el("article", "mb-3 rounded-lg border border-slate-200 p-4 text-left");
      card.append(el("p", "font-semibold text-slate-900", `${item.blood_group} · ${item.quantity} unit${Number(item.quantity) === 1 ? "" : "s"}`));
      const styles = item.status === "Available" ? "bg-green-100 text-green-800" : item.status === "Unavailable" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800";
      card.append(el("span", `mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${styles}`, item.status || "Pending"));
      card.append(el("p", "mt-2 text-xs text-slate-500", "Submitted: " + formatDate(item.created_at)));
      if (item.response_time) card.append(el("p", "mt-1 text-xs text-slate-500", "Response recorded: " + formatDate(item.response_time)));
      container.appendChild(card);
    });
  }

  stockForm.addEventListener("submit", async event => {
    event.preventDefault();
    searchMessage.classList.add("hidden");
    searchResults.classList.add("hidden");
    searchResultsContent.replaceChildren();

    const bloodGroup = $("blood-group").value;
    const quantity = Number($("quantity").value);
    if (!bloodGroup || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      message(searchMessage, "Select a blood group and enter a whole-number quantity from 1 to 100.", true);
      return;
    }

    const button = stockForm.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = "Searching…";
    try {
      const { data, error } = await supabaseClient.rpc("search_blood_bank_stock", {
        p_blood_group: bloodGroup,
        p_min_quantity: quantity
      });
      if (error) throw error;
      const banks = data || [];
      searchResults.classList.remove("hidden");
      if (!banks.length) {
        searchResultsContent.append(el("div", "rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800", `No approved Blood Bank has recorded usable ${bloodGroup} stock at the moment. You can still submit an inquiry to a selected bank.`));
        return;
      }
      banks.forEach(bank => {
        const card = el("article", "mb-3 rounded-xl border border-slate-200 p-4");
        const top = el("div", "flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between");
        const info = el("div", "min-w-0");
        info.append(el("h4", "font-semibold text-slate-900", bank.blood_bank_name));
        info.append(el("p", "mt-1 text-xs text-slate-500", bank.address || "Address not recorded"));
        top.appendChild(info);
        const qty = el("div", "shrink-0 rounded-lg bg-slate-50 px-3 py-2 text-sm font-bold text-slate-800", `${bank.available_units} reported usable unit(s)`);
        top.appendChild(qty);
        card.appendChild(top);
        const meets = Number(bank.available_units) >= quantity;
        card.append(el("p", "mt-3 text-xs " + (meets ? "text-green-700" : "text-amber-700"), meets ? "The reported quantity meets your requested amount." : `The reported quantity is below your requested amount of ${quantity}.`));
        card.append(el("p", "mt-1 text-xs text-slate-400", "Last inventory update: " + formatDate(bank.last_updated)));
        const action = el("button", "mt-3 rounded-lg border border-brand-800 px-4 py-2 text-xs font-semibold text-brand-800 hover:bg-rose-50", "Send an inquiry to this Blood Bank");
        action.type = "button";
        action.addEventListener("click", () => {
          bankSelect.value = bank.facility_id;
          $("inquiry-group").value = bloodGroup;
          $("inquiry-quantity").value = String(quantity);
          inquiryForm.scrollIntoView({ behavior: "smooth", block: "center" });
          $("inquiry-quantity").focus();
        });
        card.appendChild(action);
        searchResultsContent.appendChild(card);
      });
    } catch (error) {
      console.error("Blood stock search failed:", error);
      message(searchMessage, "Stock search failed: " + error.message, true);
    } finally {
      button.disabled = false;
      button.innerHTML = '<i class="fa-solid fa-magnifying-glass mr-2"></i>Search availability';
    }
  });

  inquiryForm.addEventListener("submit", async event => {
    event.preventDefault();
    const bankId = bankSelect.value;
    const bloodGroup = $("inquiry-group").value;
    const quantity = Number($("inquiry-quantity").value);
    if (!bankId || !bloodGroup || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      message(inquiryMessage, "Please complete all inquiry fields correctly.", true);
      return;
    }
    if (!hospitalFacilityId) {
      message(inquiryMessage, "Your Hospital facility could not be identified.", true);
      return;
    }
    inquiryButton.disabled = true;
    inquiryButton.textContent = "Submitting…";
    try {
      const { error } = await supabaseClient.from("inquiries").insert({
        hospital_facility_id: hospitalFacilityId,
        blood_bank_facility_id: bankId,
        blood_group: bloodGroup,
        quantity
      });
      if (error) throw error;
      message(inquiryMessage, "Inquiry submitted. The Blood Bank can now review and respond. An inquiry does not reserve stock.");
      inquiryForm.reset();
      await loadInquiries();
    } catch (error) {
      console.error("Inquiry submission failed:", error);
      message(inquiryMessage, "Submission failed: " + error.message, true);
    } finally {
      inquiryButton.disabled = false;
      inquiryButton.textContent = "Submit inquiry";
    }
  });

  try {
    await loadHospitalFacility();
    await Promise.all([loadApprovedBanks(), loadInquiries()]);
  } catch (error) {
    console.error("Hospital dashboard setup failed:", error);
    $("facility-status").textContent = "Could not load";
    $("facility-status-description").textContent = error.message;
  }
})();
