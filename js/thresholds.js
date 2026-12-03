
const thresholdList = document.getElementById("threshold-list");
const thresholdMessage = document.getElementById("threshold-message");
const saveButton = document.getElementById("save-thresholds");

const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

let facilityId = null;
let currentThresholds = {};

function showThresholdMessage(message, isError = false) {
  thresholdMessage.textContent = message;
  thresholdMessage.className = isError
    ? "mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
    : "mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700";
}

async function loadThresholds() {
  thresholdList.textContent = "Loading threshold settings...";

  const { data: { user }, error: authError } =
    await supabaseClient.auth.getUser();

  if (authError || !user) {
    thresholdList.textContent = "Please sign in again.";
    showThresholdMessage("Could not identify your account.", true);
    return;
  }

  const { data: facilities, error: facilityError } = await supabaseClient
    .from("facilities")
    .select("id")
    .eq("owner_profile_id", user.id)
    .eq("facility_type", "Blood Bank")
    .eq("verification_status", "Approved")
    .limit(1);

  if (facilityError || !facilities || facilities.length === 0) {
    thresholdList.textContent = "No approved Blood Bank facility found.";
    showThresholdMessage(
      facilityError?.message || "Your approved facility could not be found.",
      true
    );
    return;
  }

  facilityId = facilities[0].id;

  const { data, error } = await supabaseClient
    .from("stock_thresholds")
    .select("id, blood_group, minimum_quantity")
    .eq("facility_id", facilityId);

  if (error) {
    thresholdList.textContent = "Could not load threshold settings.";
    showThresholdMessage("Loading failed: " + error.message, true);
    return;
  }

  currentThresholds = {};

  (data || []).forEach(item => {
    currentThresholds[item.blood_group] = item;
  });

  renderThresholds();
}

function renderThresholds() {
  thresholdList.replaceChildren();

  bloodGroups.forEach(group => {
    const existing = currentThresholds[group];

    const card = document.createElement("div");
    card.className = "border border-slate-200 rounded-xl p-4";

    const label = document.createElement("label");
    label.className = "block text-sm font-semibold text-slate-700 mb-2";
    label.textContent = group + " Minimum Stock";

    const input = document.createElement("input");
    input.type = "number";
    input.min = "0";
    input.max = "100000";
    input.step = "1";
    input.required = true;
    input.id = "threshold-" + group.replace("+", "plus").replace("-", "minus");
    input.dataset.group = group;
    input.value = existing ? existing.minimum_quantity : "0";
    input.className = "w-full border border-slate-300 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-red-200";

    const hint = document.createElement("p");
    hint.className = "text-xs text-slate-400 mt-2";
    hint.textContent = existing ? "Saved threshold" : "Not configured yet";

    card.append(label, input, hint);
    thresholdList.appendChild(card);
  });
}

async function saveThresholds() {
  if (!facilityId) {
    showThresholdMessage("Your Blood Bank facility is not available.", true);
    return;
  }

  const inputs = [...thresholdList.querySelectorAll("input[data-group]")];

  const values = inputs.map(input => ({
    blood_group: input.dataset.group,
    minimum_quantity: Number(input.value)
  }));

  const invalid = values.find(item =>
    !Number.isInteger(item.minimum_quantity) ||
    item.minimum_quantity < 0 ||
    item.minimum_quantity > 100000
  );

  if (invalid) {
    showThresholdMessage(
      "Enter a whole number between 0 and 100,000 for every blood group.",
      true
    );
    return;
  }

  saveButton.disabled = true;
  saveButton.textContent = "Saving...";

  try {
    const { data: { user }, error: authError } =
      await supabaseClient.auth.getUser();

    if (authError || !user) {
      throw new Error("Your session has expired. Please sign in again.");
    }

    for (const item of values) {
      const existing = currentThresholds[item.blood_group];

      if (existing) {
        const { error } = await supabaseClient
          .from("stock_thresholds")
          .update({
            minimum_quantity: item.minimum_quantity,
            updated_by: user.id,
            updated_at: new Date().toISOString()
          })
          .eq("id", existing.id)
          .eq("facility_id", facilityId);

        if (error) throw error;
      } else {
        const { data, error } = await supabaseClient
          .from("stock_thresholds")
          .insert({
            facility_id: facilityId,
            blood_group: item.blood_group,
            minimum_quantity: item.minimum_quantity,
            updated_by: user.id
          })
          .select("id, blood_group, minimum_quantity")
          .single();

        if (error) throw error;

        currentThresholds[item.blood_group] = data;
      }
    }

    showThresholdMessage("All threshold settings were saved successfully.");
    await loadThresholds();

  } catch (error) {
    console.error("Threshold saving failed:", error);
    showThresholdMessage("Could not save thresholds: " + error.message, true);
  } finally {
    saveButton.disabled = false;
    saveButton.innerHTML =
      '<i class="fa-solid fa-floppy-disk mr-2"></i>Save Thresholds';
  }
}

saveButton.addEventListener("click", saveThresholds);

loadThresholds();
