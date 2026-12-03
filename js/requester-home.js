
(async function () {
  const profile = await BCBoot.start({
    protect: true,
    roles: ["requester"],
    page: "requester-home"
  });

  if (!profile) return;

  const $ = id => document.getElementById(id);

  $("requester-name").textContent = profile.full_name;

  const container = $("my-requests-container");
  const message = $("requester-message");
  const refreshBtn = $("refresh-requests");

  function element(tag, className, text) {
    const el = document.createElement(tag);
    el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function showMessage(text, isError = false) {
    message.textContent = text;
    message.className = isError
      ? "text-sm text-red-600 mb-4"
      : "text-sm text-green-700 mb-4";
  }

  function createRequestCard(request) {
    const card = element(
      "article",
      "border border-slate-200 rounded-xl p-5"
    );

    const header = element(
      "div",
      "flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3"
    );

    const title = element(
      "h3",
      "text-lg font-bold text-slate-900",
      request.blood_group + " Blood Request"
    );

    const statusColors = {
      Pending: "bg-amber-100 text-amber-700",
      Verified: "bg-blue-100 text-blue-700",
      Matching: "bg-indigo-100 text-indigo-700",
      "Partially Fulfilled": "bg-purple-100 text-purple-700",
      Fulfilled: "bg-green-100 text-green-700",
      Rejected: "bg-red-100 text-red-700",
      Cancelled: "bg-slate-100 text-slate-700",
      Expired: "bg-slate-100 text-slate-700"
    };

    const status = element(
      "span",
      "px-3 py-1 rounded-full text-xs font-semibold " +
        (statusColors[request.status] || "bg-slate-100 text-slate-700"),
      request.status
    );

    header.append(title, status);

    const details = element(
      "div",
      "grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-600 mt-4"
    );

    const fields = [
      ["Facility", request.facility_name || "Not provided"],
      ["Address", request.address || "Not provided"],
      ["Quantity", request.quantity + " " + request.quantity_unit],
      ["Urgency", request.urgency],
      ["Required at", new Date(request.required_at).toLocaleString()],
      ["Submitted", new Date(request.created_at).toLocaleString()]
    ];

    fields.forEach(([label, value]) => {
      const item = element("p", "");
      item.appendChild(
        element("span", "font-semibold text-slate-800", label + ": ")
      );
      item.appendChild(document.createTextNode(String(value)));
      details.appendChild(item);
    });

    const reference = element(
      "p",
      "text-xs text-slate-400 mt-4 break-all",
      "Request reference: " + request.id
    );

    card.append(header, details, reference);
    return card;
  }

  async function loadRequests() {
    refreshBtn.disabled = true;
    container.replaceChildren(
      element("p", "text-center py-8 text-slate-400",
        "Loading your requests...")
    );

    const session = await BCSession.getSession();

    if (!session) {
      showMessage("Your session has expired. Please log in again.", true);
      refreshBtn.disabled = false;
      return;
    }

    const { data, error } = await supabaseClient
      .from("blood_requests")
      .select("id, blood_group, quantity, quantity_unit, urgency, required_at, facility_name, address, status, created_at")
      .eq("requester_profile_id", session.user.id)
      .order("created_at", { ascending: false });

    refreshBtn.disabled = false;

    if (error) {
      container.replaceChildren();
      showMessage("Could not load your requests: " + error.message, true);
      return;
    }

    const requests = data || [];

    $("total-requests").textContent = requests.length;

    $("pending-requests").textContent =
      requests.filter(r => r.status === "Pending").length;

    $("active-requests").textContent =
      requests.filter(r =>
        ["Verified", "Matching", "Partially Fulfilled"].includes(r.status)
      ).length;

    if (!requests.length) {
      container.replaceChildren(
        element(
          "div",
          "text-center py-12 text-slate-400",
          "You haven't submitted any blood requests yet."
        )
      );
      return;
    }

    container.replaceChildren();

    requests.forEach(request => {
      container.appendChild(createRequestCard(request));
    });
  }

  refreshBtn.addEventListener("click", loadRequests);

  await loadRequests();
})();
