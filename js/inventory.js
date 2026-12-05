
const inventoryTable = document.getElementById("inventory-table-body");
const inventoryMessage = document.getElementById("inventory-message");
const emptyState = document.getElementById("inventory-empty");

let inventoryRecords = [];

function showInventoryMessage(message, isError = false) {
  inventoryMessage.textContent = message;
  inventoryMessage.className = isError
    ? "mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
    : "mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700";
}

function formatDate(value) {
  if (!value) return "Not recorded";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Invalid date";

  return date.toLocaleDateString();
}

function renderInventory() {
  const search = document.getElementById("inventory-search").value
    .trim()
    .toLowerCase();

  const selectedGroup = document.getElementById("blood-group-filter").value;

  const filtered = inventoryRecords.filter(unit => {
    const matchesSearch = (unit.unit_code || "")
      .toLowerCase()
      .includes(search);

    const matchesGroup = !selectedGroup ||
      unit.blood_group === selectedGroup;

    return matchesSearch && matchesGroup;
  });

  inventoryTable.replaceChildren();

  if (filtered.length === 0) {
    emptyState.classList.remove("hidden");
    inventoryTable.closest("table").classList.add("hidden");
    return;
  }

  emptyState.classList.add("hidden");
  inventoryTable.closest("table").classList.remove("hidden");

  filtered.forEach(unit => {
    const row = document.createElement("tr");
    row.className = "hover:bg-slate-50";

    const values = [
      unit.unit_code || "—",
      unit.blood_group || "—",
      unit.unit_status || "—",
      formatDate(unit.expiry_date),
      formatDate(unit.created_at)
    ];

    values.forEach((value, index) => {
      const cell = document.createElement("td");
      cell.className = "px-5 py-4 whitespace-nowrap";

      if (index === 0) {
        cell.classList.add("font-semibold", "text-slate-800");
      } else if (index === 2) {
        cell.classList.add("text-slate-600");
      } else {
        cell.classList.add("text-slate-500");
      }

      cell.textContent = value;
      row.appendChild(cell);
    });

    inventoryTable.appendChild(row);
  });
}

function updateInventorySummary() {
  const now = new Date();
  const sevenDaysFromNow = new Date();
  sevenDaysFromNow.setDate(now.getDate() + 7);

  const expired = inventoryRecords.filter(unit =>
    unit.expiry_date &&
    new Date(unit.expiry_date) < now
  ).length;

  const expiring = inventoryRecords.filter(unit => {
    if (!unit.expiry_date) return false;

    const expiry = new Date(unit.expiry_date);

    return expiry >= now && expiry <= sevenDaysFromNow;
  }).length;

  document.getElementById("total-units").textContent =
    inventoryRecords.length;

  document.getElementById("expired-units").textContent = expired;
  document.getElementById("expiring-units").textContent = expiring;
}

async function loadInventory() {
  inventoryTable.innerHTML = `
    <tr>
      <td colspan="5" class="text-center py-10 text-slate-500">
        Loading inventory...
      </td>
    </tr>
  `;

  emptyState.classList.add("hidden");
  inventoryTable.closest("table").classList.remove("hidden");
  inventoryMessage.classList.add("hidden");

  const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
  if (authError || !user) {
    showInventoryMessage("Your session has expired. Please sign in again.", true);
    return;
  }

  const { data: facility, error: facilityError } = await supabaseClient
    .from("facilities")
    .select("id")
    .eq("owner_profile_id", user.id)
    .eq("facility_type", "Blood Bank")
    .eq("verification_status", "Approved")
    .maybeSingle();

  if (facilityError || !facility) {
    showInventoryMessage(facilityError?.message || "No approved Blood Bank facility was found.", true);
    return;
  }

  const { data, error } = await supabaseClient
    .from("blood_units")
    .select("id, unit_code, blood_group, unit_status, expiry_date, created_at")
    .eq("facility_id", facility.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Inventory loading failed:", error);

    inventoryTable.replaceChildren();
    inventoryTable.closest("table").classList.add("hidden");
    emptyState.classList.remove("hidden");

    showInventoryMessage(
      "Could not load inventory: " + error.message,
      true
    );

    return;
  }

  inventoryRecords = data || [];

  updateInventorySummary();
  renderInventory();

  if (inventoryRecords.length === 0) {
    showInventoryMessage(
      "Inventory loaded successfully. No blood units have been recorded yet."
    );
  }
}

document.getElementById("refresh-inventory")
  .addEventListener("click", loadInventory);

document.getElementById("inventory-search")
  .addEventListener("input", renderInventory);

document.getElementById("blood-group-filter")
  .addEventListener("change", renderInventory);

loadInventory();
