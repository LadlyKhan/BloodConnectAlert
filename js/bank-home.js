(async function () {
  const profile = await BCBoot.start({ protect: true, roles: ["blood_bank"], page: "bank-home" });
  if (!profile) return;

  const $ = id => document.getElementById(id);
  const groups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
  const names = { "A+":"A Positive", "A-":"A Negative", "B+":"B Positive", "B-":"B Negative", "AB+":"AB Positive", "AB-":"AB Negative", "O+":"O Positive", "O-":"O Negative" };
  const groupList = $("blood-group-list");
  const inquiryList = $("bank-inquiry-list");

  function el(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function dateLabel(value) {
    if (!value) return "Not recorded";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Not recorded" : date.toLocaleString("en-BD", { day:"2-digit", month:"short", year:"numeric" });
  }

  try {
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) throw new Error("Please sign in again.");

    const { data: facility, error: facilityError } = await supabaseClient
      .from("facilities").select("id, name, verification_status")
      .eq("owner_profile_id", user.id).eq("facility_type", "Blood Bank")
      .eq("verification_status", "Approved").maybeSingle();
    if (facilityError) throw facilityError;
    if (!facility) throw new Error("An approved Blood Bank facility is required to view live stock.");

    const [unitsResult, thresholdsResult, inquiriesResult] = await Promise.all([
      supabaseClient.from("blood_units")
        .select("id, blood_group, unit_status, expiry_date, updated_at")
        .eq("facility_id", facility.id),
      supabaseClient.from("stock_thresholds")
        .select("blood_group, minimum_quantity")
        .eq("facility_id", facility.id),
      supabaseClient.from("inquiries")
        .select("id, hospital_facility_id, blood_group, quantity, status, created_at")
        .eq("blood_bank_facility_id", facility.id)
        .order("created_at", { ascending: false }).limit(5)
    ]);
    if (unitsResult.error) throw unitsResult.error;
    if (thresholdsResult.error) throw thresholdsResult.error;
    if (inquiriesResult.error) throw inquiriesResult.error;

    const now = new Date();
    const units = unitsResult.data || [];
    const usable = units.filter(unit => unit.unit_status === "Available" && (!unit.expiry_date || new Date(unit.expiry_date) >= now));
    const counts = Object.fromEntries(groups.map(group => [group, 0]));
    usable.forEach(unit => { counts[unit.blood_group] = (counts[unit.blood_group] || 0) + 1; });
    const thresholds = Object.fromEntries((thresholdsResult.data || []).map(item => [item.blood_group, Number(item.minimum_quantity)]));
    const availableGroups = groups.filter(group => counts[group] > 0).length;
    const shortageGroups = groups.filter(group => Object.prototype.hasOwnProperty.call(thresholds, group) && counts[group] < thresholds[group]).length;
    const inquiries = inquiriesResult.data || [];
    const pending = inquiries.filter(item => item.status === "Pending").length;

    $("usable-units-count").textContent = usable.length;
    $("available-groups-count").textContent = availableGroups;
    $("shortage-groups-count").textContent = shortageGroups;
    $("pending-inquiries-count").textContent = pending;
    $("bank-data-status").innerHTML = '<i class="fa-regular fa-clock mr-1"></i>Updated from Supabase';
    $("bank-inventory-status").innerHTML = '<i class="fa-solid fa-database"></i>Live inventory records';

    groupList.replaceChildren();
    groups.forEach(group => {
      const count = counts[group] || 0;
      const configured = Object.prototype.hasOwnProperty.call(thresholds, group);
      const isShort = configured && count < thresholds[group];
      const row = el("div", "grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_1fr_1fr] gap-3 items-center px-5 py-3.5");
      const left = el("div", "flex items-center gap-3");
      left.append(el("span", "blood-type", group.replace("-", "−")), el("span", "text-sm font-semibold text-slate-800", names[group]));
      const qty = el("span", "hidden sm:block text-sm text-slate-700", String(count));
      const state = el("span", "text-right sm:text-left text-xs " + (isShort ? "text-amber-700" : count ? "text-green-700" : "text-slate-400"),
        !configured ? "Threshold not set" : isShort ? "Below threshold" : count ? "Stock recorded" : "No usable stock");
      row.append(left, qty, state);
      groupList.appendChild(row);
    });

    inquiryList.replaceChildren();
    if (!inquiries.length) {
      inquiryList.append(el("div", "px-5 py-10 text-center text-sm text-slate-500", "No hospital inquiries have been submitted to your Blood Bank yet."));
    } else {
      inquiries.forEach(item => {
        const card = el("div", "flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between");
        const details = el("div", "min-w-0");
        details.append(
          el("p", "font-semibold text-slate-900", `${item.blood_group} · ${item.quantity} unit${Number(item.quantity) === 1 ? "" : "s"}`),
          el("p", "mt-1 text-xs text-slate-500", `Hospital reference: ${String(item.hospital_facility_id || "").slice(0, 8)} · ${dateLabel(item.created_at)}`)
        );
        const status = el("span", "inline-flex w-fit rounded-full px-3 py-1 text-xs font-semibold " + (item.status === "Available" ? "bg-green-50 text-green-700" : item.status === "Unavailable" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"), item.status || "Pending");
        card.append(details, status);
        inquiryList.appendChild(card);
      });
    }
  } catch (error) {
    console.error("Blood Bank dashboard load failed:", error);
    $("bank-data-status").textContent = "Live data could not be loaded";
    $("bank-inventory-status").textContent = error.message;
    groupList.replaceChildren(el("p", "px-5 py-8 text-sm text-red-600", error.message));
    inquiryList.replaceChildren(el("p", "px-5 py-8 text-sm text-red-600", "Could not load recent inquiries."));
  }
})();
