(async function () {
  // Only Hospital and Blood Bank users may open this page.
  const profile = await BCBoot.start({ protect: true, roles: ["hospital", "blood_bank"] });
  if (!profile) return;

  const session = await BCSession.getSession();
  const userId = session.user.id;
  const facilityType = profile.role; // "Hospital" or "Blood Bank"

  const $ = (id) => document.getElementById(id);
  const form = $("facility-form");
  const btn = $("save-btn");
  const msg = $("form-message");
  let facility = null;

  const STATUS = {
    Pending:   { cls: "bg-amber-100 text-amber-800", text: "Your facility is waiting for verification. Trusted operations stay locked until it is approved." },
    Approved:  { cls: "bg-green-100 text-green-800", text: "Your facility is verified. Trusted operations are available." },
    Rejected:  { cls: "bg-red-100 text-red-800",     text: "Your facility was not approved. Please contact the administrator." },
    Suspended: { cls: "bg-slate-200 text-slate-700", text: "Your facility is suspended. Trusted operations are locked." }
  };

  function showMessage(text, isError) {
    msg.textContent = text;
    msg.className = "text-sm " + (isError ? "text-red-600" : "text-green-700");
  }

  function render() {
    form.classList.remove("hidden");
    if (facility) {
      $("page-title").textContent = "My " + facilityType;
      $("page-sub").textContent = "Facility type: " + facilityType + ". You can update the details below.";
      $("f-name").value = facility.name || "";
      $("f-address").value = facility.address || "";
      $("f-contact").value = facility.contact || "";
      $("f-rep").value = facility.representative_name || "";
      btn.textContent = "Save changes";

      const s = STATUS[facility.verification_status] || STATUS.Pending;
      $("status-badge").textContent = facility.verification_status;
      $("status-badge").className = "shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold " + s.cls;
      $("status-text").textContent = s.text;
      $("status-card").classList.remove("hidden");
    } else {
      $("page-title").textContent = "Register your " + facilityType;
      $("page-sub").textContent = "New facilities start as Pending until an administrator verifies them.";
      btn.textContent = "Register facility";
      $("status-card").classList.add("hidden");
    }
  }

  async function load() {
    const { data, error } = await supabaseClient
      .from("facilities")
      .select("*")
      .eq("owner_profile_id", userId)
      .order("created_at", { ascending: true })
      .limit(1);
    if (error) {
      console.error("Facility load failed:", error);
      $("page-sub").textContent = "Could not load your facility: " + error.message;
      return;
    }
    facility = data && data.length ? data[0] : null;
    render();
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("f-name").value.trim();
    const address = $("f-address").value.trim();
    const contact = $("f-contact").value.trim() || null;
    const representative_name = $("f-rep").value.trim() || null;

    if (!name || !address) {
      return showMessage("Facility name and address are required.", true);
    }

    btn.disabled = true;
    let error;

    if (facility) {
      // Only the four columns the database allows. Verification status is never sent.
      ({ error } = await supabaseClient
        .from("facilities")
        .update({ name, address, contact, representative_name })
        .eq("id", facility.id));
    } else {
      // Status is not sent: the database defaults it to Pending.
      ({ error } = await supabaseClient
        .from("facilities")
        .insert({ owner_profile_id: userId, facility_type: facilityType, name, address, contact, representative_name }));
    }

    btn.disabled = false;
    if (error) {
      console.error("Facility save failed:", error);
      return showMessage("Could not save: " + error.message, true);
    }
    showMessage(facility ? "Changes saved." : "Facility registered. Status: Pending.", false);
    await load();
  });

  await load();
})();