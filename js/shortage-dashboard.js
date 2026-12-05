
const shortageBody = document.getElementById("shortage-table-body");
const shortageMessage = document.getElementById("shortage-message");

const groups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

function showShortageMessage(message, isError = false) {
  shortageMessage.textContent = message;
  shortageMessage.className = isError
    ? "mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
    : "mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700";
}

async function loadShortageDashboard() {
  shortageBody.innerHTML = `
    <tr><td colspan="4" class="text-center py-10 text-slate-500">
      Loading shortage analysis...
    </td></tr>
  `;

  shortageMessage.classList.add("hidden");

  try {
    const { data: { user }, error: authError } =
      await supabaseClient.auth.getUser();

    if (authError || !user) {
      throw new Error("Your session has expired. Please sign in again.");
    }

    const { data: facilities, error: facilityError } = await supabaseClient
      .from("facilities")
      .select("id")
      .eq("owner_profile_id", user.id)
      .eq("facility_type", "Blood Bank")
      .eq("verification_status", "Approved")
      .limit(1);

    if (facilityError) throw facilityError;

    if (!facilities || facilities.length === 0) {
      throw new Error("No approved Blood Bank facility was found.");
    }

    const facilityId = facilities[0].id;

    const [unitsResult, thresholdsResult] = await Promise.all([
      supabaseClient
        .from("blood_units")
        .select("blood_group, unit_status, expiry_date")
        .eq("facility_id", facilityId),

      supabaseClient
        .from("stock_thresholds")
        .select("blood_group, minimum_quantity")
        .eq("facility_id", facilityId)
    ]);

    if (unitsResult.error) throw unitsResult.error;
    if (thresholdsResult.error) throw thresholdsResult.error;

    const now = new Date();

    const validUnits = (unitsResult.data || []).filter(unit => {
      if (unit.unit_status !== "Available") return false;
      if (!unit.expiry_date) return true;
      return new Date(unit.expiry_date) >= now;
    });

    const unitCounts = {};
    validUnits.forEach(unit => {
      unitCounts[unit.blood_group] =
        (unitCounts[unit.blood_group] || 0) + 1;
    });

    const thresholdMap = {};
    (thresholdsResult.data || []).forEach(item => {
      thresholdMap[item.blood_group] = item.minimum_quantity;
    });

    let below = 0;
    let adequate = 0;
    let unconfigured = 0;

    shortageBody.replaceChildren();

    groups.forEach(group => {
      const count = unitCounts[group] || 0;
      const hasThreshold = Object.prototype.hasOwnProperty.call(
        thresholdMap, group
      );

      const threshold = hasThreshold ? thresholdMap[group] : null;

      let assessment;
      let assessmentClass;

      if (!hasThreshold) {
        assessment = "Not configured";
        assessmentClass = "bg-amber-50 text-amber-700";
        unconfigured++;
      } else if (count < threshold) {
        assessment = "Below threshold";
        assessmentClass = "bg-red-50 text-red-700";
        below++;
      } else {
        assessment = "Meets threshold";
        assessmentClass = "bg-green-50 text-green-700";
        adequate++;
      }

      const row = document.createElement("tr");
      row.className = "hover:bg-slate-50";

      const values = [
        group,
        String(count),
        hasThreshold ? String(threshold) : "Not set",
        assessment
      ];

      values.forEach((value, index) => {
        const cell = document.createElement("td");
        cell.className = "px-5 py-4 whitespace-nowrap";

        if (index === 0) {
  cell.classList.add("font-bold", "text-slate-800");
  cell.textContent = value;
}else if (index === 3) {
          const badge = document.createElement("span");
          badge.className =
            "inline-flex rounded-full px-3 py-1 text-xs font-semibold " +
            assessmentClass;
          badge.textContent = value;
          cell.appendChild(badge);
        } else {
          cell.classList.add("text-slate-600");
          cell.textContent = value;
        }

        row.appendChild(cell);
      });

      shortageBody.appendChild(row);
    });

    document.getElementById("shortage-count").textContent = below;
    document.getElementById("adequate-count").textContent = adequate;
    document.getElementById("unconfigured-count").textContent = unconfigured;

    if (validUnits.length === 0) {
      showShortageMessage(
        "Analysis loaded. No non-expired inventory records were found."
      );
    }

  } catch (error) {
    console.error("Shortage dashboard loading failed:", error);

    shortageBody.innerHTML = `
      <tr><td colspan="4" class="text-center py-10 text-red-600">
        Could not load shortage analysis.
      </td></tr>
    `;

    showShortageMessage(error.message, true);
  }
}

document.getElementById("refresh-shortage")
  .addEventListener("click", loadShortageDashboard);

loadShortageDashboard();
