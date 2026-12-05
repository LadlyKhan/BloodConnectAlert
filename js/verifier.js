
(async function () {
  const profile = await BCBoot.start({
    protect: true,
    roles: ["verifier"],
    page: "verifier-home"
  });

  if (!profile) return;

  const $ = (id) => document.getElementById(id);

  $("verifier-name").textContent = profile.full_name;

  const container = $("requests-container");
  const message = $("page-message");
  const refreshBtn = $("refresh-btn");

  function showMessage(text, isError = false) {
    message.textContent = text;
    message.className = isError
      ? "text-sm text-red-600 mb-4"
      : "text-sm text-green-700 mb-4";
  }

  function createElement(tag, className, text) {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text ?? "";
    return el;
  }

  async function loadRequests() {
    refreshBtn.disabled = true;
    container.replaceChildren(
      createElement("p", "text-center py-8 text-slate-400",
        "Loading requests...")
    );

    const { data, error } = await supabaseClient.rpc(
      "get_pending_blood_requests"
    );

    refreshBtn.disabled = false;

    if (error) {
      container.replaceChildren(
        createElement("p", "text-red-600 text-sm", error.message)
      );
      showMessage("Could not load requests.", true);
      return;
    }

    $("pending-count").textContent = data.length;

    if (!data.length) {
      container.replaceChildren(
        createElement(
          "div",
          "text-center py-12 text-slate-400",
          "No pending blood requests at the moment."
        )
      );
      return;
    }

    container.replaceChildren();

    data.forEach(request => {
      container.appendChild(createRequestCard(request));
    });
  }

  function createRequestCard(request) {
    const card = createElement(
      "article",
      "border border-slate-200 rounded-xl p-5"
    );

    const top = createElement(
      "div",
      "flex flex-col sm:flex-row sm:justify-between gap-3 mb-4"
    );

    const heading = createElement(
      "div",
      "font-bold text-slate-900 text-lg",
      request.blood_group + " Blood Request"
    );

    const urgencyColors = {
      Critical: "bg-red-100 text-red-700",
      Urgent: "bg-amber-100 text-amber-700",
      Normal: "bg-blue-100 text-blue-700"
    };

    const urgency = createElement(
      "span",
      "px-3 py-1 rounded-full text-xs font-semibold " +
        (urgencyColors[request.urgency] || "bg-slate-100 text-slate-700"),
      request.urgency
    );

    top.append(heading, urgency);

    const details = createElement(
      "div",
      "grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-600 mb-5"
    );

    const fields = [
      ["Facility", request.facility_name || "Not provided"],
      ["Address", request.address],
      ["Quantity", request.quantity + " " + request.quantity_unit],
      ["Required at", new Date(request.required_at).toLocaleString()],
      ["Patient reference", request.patient_reference || "Not provided"],
      ["Contact", request.requester_contact || "Not provided"]
    ];

    fields.forEach(([label, value]) => {
      const item = createElement("div", "");
      item.appendChild(
        createElement("span", "font-semibold text-slate-800", label + ": ")
      );
      item.appendChild(document.createTextNode(value));
      details.appendChild(item);
    });

    const actions = createElement(
      "div",
      "flex flex-wrap gap-3"
    );

    const verifyBtn = createElement(
      "button",
      "px-4 py-2 rounded-lg bg-green-700 text-white text-sm font-semibold hover:bg-green-800 disabled:opacity-50",
      "Verify & Start Matching"
    );

    const rejectBtn = createElement(
      "button",
      "px-4 py-2 rounded-lg bg-white border border-red-200 text-red-700 text-sm font-semibold hover:bg-red-50 disabled:opacity-50",
      "Reject"
    );

    const result = createElement(
      "p",
      "text-sm mt-3"
    );

    
async function review(decision) {

  let reason = "Verified by the assigned Verifier.";

  // Ask for a reason before rejecting
  if (decision === "Rejected") {
    const enteredReason = window.prompt(
      "Please enter the reason for rejecting this blood request:"
    );

    if (enteredReason === null) {
      return;
    }

    reason = enteredReason.trim();

    if (!reason) {
      result.textContent = "A rejection reason is required.";
      result.className = "text-sm text-red-600 mt-3";
      return;
    }
  }

  verifyBtn.disabled = true;
  rejectBtn.disabled = true;

  const { data, error } = await supabaseClient.rpc(
    "review_blood_request",
    {
      p_request_id: request.id,
      p_decision: decision,
      p_reason: reason
    }
  );

  if (error) {
    result.textContent = error.message;
    result.className = "text-sm text-red-600 mt-3";
    verifyBtn.disabled = false;
    rejectBtn.disabled = false;
    return;
  }

  if (decision === "Rejected") {
    result.textContent = "Request rejected successfully.";
    result.className = "text-sm text-green-700 mt-3";
    await loadRequests();
    return;
  }

  // Existing approval workflow — preserved
  const { data: count, error: matchError } =
    await supabaseClient.rpc(
      "dispatch_initial_donor_alerts",
      { p_request_id: request.id }
    );

  if (matchError) {
    result.textContent =
      "Request verified, but matching failed: " +
      matchError.message;
    result.className = "text-sm text-red-600 mt-3";
    verifyBtn.textContent = "Matching failed";
    verifyBtn.disabled = true;
    return;
  }

  result.textContent =
    "Verified successfully. " + count +
    " donor alert(s) created in the 3 km stage.";

  result.className = "text-sm text-green-700 mt-3";

  setTimeout(() => {
    loadRequests();
  }, 3000);
}


    verifyBtn.addEventListener("click", () => review("Verified"));
    rejectBtn.addEventListener("click", () => review("Rejected"));

    actions.append(verifyBtn, rejectBtn);
    card.append(top, details, actions, result);

    return card;
  }
  // Load the additional Verifier navigation sections.
  
  // Load the additional Verifier navigation sections.
  async function loadVerifierViews() {
    const activeContainer = $("active-requests-container");
    const matchingContainer = $("matching-container");

    activeContainer.textContent = "Loading active requests...";
    matchingContainer.textContent = "Loading matching results...";

    const [activeResult, alertsResult] = await Promise.all([
      supabaseClient
        .from("blood_requests")
        .select("id, status, blood_group, quantity, quantity_unit, urgency, facility_name, address, required_at, created_at")
        .in("status", ["Verified", "Matching", "Partially Fulfilled"])
        .order("created_at", { ascending: false }),

      supabaseClient
        .from("alerts")
        .select("id, request_id, stage, response_status, response_reason, delivery_status, alerted_at")
        .order("alerted_at", { ascending: false })
    ]);

    const activeRequests = activeResult.data || [];
    const alerts = alertsResult.data || [];

    if (activeResult.error) {
      activeContainer.textContent =
        "Could not load active requests: " + activeResult.error.message;
    } else if (!activeRequests.length) {
      activeContainer.textContent = "No active requests found.";
    } else {
      activeContainer.replaceChildren();

      activeRequests.forEach(request => {
        const card = createElement(
          "article",
          "border border-slate-200 rounded-xl p-4"
        );

        card.append(
          createElement("h3", "font-bold text-slate-900",
            request.blood_group + " Blood Request"),
          createElement(
            "span",
            "inline-block mt-2 px-3 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-700",
            request.status
          ),
          createElement(
            "p",
            "text-sm text-slate-600 mt-3",
            (request.facility_name || "Facility not provided") +
              " · " + request.quantity + " " + request.quantity_unit
          ),
          createElement(
            "p",
            "text-xs text-slate-500 mt-2",
            "Urgency: " + request.urgency
          )
        );

        activeContainer.appendChild(card);
      });
    }

    if (alertsResult.error) {
      matchingContainer.textContent =
        "Could not load matching results: " + alertsResult.error.message;
    } else if (!alerts.length) {
      matchingContainer.textContent =
        "No donor alerts have been generated yet.";
    } else {
      matchingContainer.replaceChildren();

      alerts.forEach(alert => {
        const card = createElement(
          "article",
          "border border-slate-200 rounded-xl p-4"
        );

        card.append(
          createElement("h3", "font-semibold text-slate-900", "Donor Alert"),
          createElement(
            "p",
            "text-xs text-slate-500 mt-2",
            "Request ID: " + alert.request_id
          ),
          createElement(
            "p",
            "text-sm text-slate-600 mt-2",
            "Matching stage: " + (alert.stage || "Not available")
          ),
          createElement(
            "p",
            "text-sm font-semibold mt-2",
            "Donor response: " + (alert.response_status || "Unknown")
          ),
          createElement(
            "p",
            "text-xs text-slate-500 mt-1",
            "Delivery status: " + (alert.delivery_status || "Not available")
          )
        );

        if (alert.response_status === "Declined" && alert.response_reason) {
          card.appendChild(createElement(
            "p",
            "mt-3 rounded-lg bg-amber-50 border border-amber-100 px-3 py-2 text-sm text-amber-800",
            "Decline reason: " + alert.response_reason
          ));
        }

        matchingContainer.appendChild(card);
      });
    }

    const pendingAlerts =
      alerts.filter(a => a.response_status === "Pending").length;
    const acceptedAlerts =
      alerts.filter(a => a.response_status === "Accepted").length;
    const declinedAlerts =
      alerts.filter(a => a.response_status === "Declined").length;
    const totalAlerts = alerts.length;

    $("overview-pending").textContent = $("pending-count").textContent;
    $("overview-active").textContent =
      activeResult.error ? "—" : activeRequests.length;
    $("overview-alerts").textContent =
      alertsResult.error ? "—" : totalAlerts;
    $("overview-accepted").textContent =
      alertsResult.error ? "—" : acceptedAlerts;

    $("dashboard-pending-alerts").textContent =
      alertsResult.error ? "—" : pendingAlerts;
    $("dashboard-accepted-alerts").textContent =
      alertsResult.error ? "—" : acceptedAlerts;
    $("dashboard-declined-alerts").textContent =
      alertsResult.error ? "—" : declinedAlerts;

    const acceptanceRate = totalAlerts
      ? Math.round((acceptedAlerts / totalAlerts) * 100)
      : 0;

    $("acceptance-rate").textContent =
      alertsResult.error ? "—" : acceptanceRate + "%";

    $("pending-bar").style.width =
      (totalAlerts ? pendingAlerts / totalAlerts * 100 : 0) + "%";
    $("accepted-bar").style.width =
      (totalAlerts ? acceptedAlerts / totalAlerts * 100 : 0) + "%";
    $("declined-bar").style.width =
      (totalAlerts ? declinedAlerts / totalAlerts * 100 : 0) + "%";

    const errors = [];
    if (activeResult.error) errors.push("Active requests unavailable.");
    if (alertsResult.error) errors.push("Matching statistics unavailable.");

    $("overview-message").textContent = errors.length
      ? errors.join(" ")
      : "Analytics calculated from stored Supabase donor alert records.";
  }

  // Request History
  async function loadRequestHistory() {
    const historyContainer = $("request-history-container");
    if (!historyContainer) return;

    historyContainer.textContent = "Loading request history...";

    const { data: history, error } = await supabaseClient
      .from("request_status_history")
      .select("request_id, previous_status, new_status, changed_by, reason, created_at")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      historyContainer.textContent =
        "Could not load request history: " + error.message;
      return;
    }

    if (!history || !history.length) {
      historyContainer.textContent =
        "No request decisions have been recorded yet.";
      return;
    }

    const verifierIds = [
      ...new Set(history.map(item => item.changed_by).filter(Boolean))
    ];

    const verifierNames = {};

    if (verifierIds.length) {
      const { data: profiles } = await supabaseClient
        .from("profiles")
        .select("id, full_name")
        .in("id", verifierIds);

      (profiles || []).forEach(profile => {
        verifierNames[profile.id] = profile.full_name;
      });
    }

    const table = document.createElement("table");
    table.className = "min-w-full text-sm text-left";

    const thead = document.createElement("thead");
    thead.className = "bg-slate-50 text-slate-600";

    const headerRow = document.createElement("tr");

    [
      "Request ID",
      "Previous Status",
      "Decision",
      "Reason",
      "Verifier",
      "Date & Time"
    ].forEach(label => {
      const th = document.createElement("th");
      th.className = "px-4 py-3 font-semibold whitespace-nowrap";
      th.textContent = label;
      headerRow.appendChild(th);
    });

    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    tbody.className = "divide-y divide-slate-100";

    history.forEach(item => {
      const row = document.createElement("tr");
      row.className = "hover:bg-slate-50";

      const values = [
        item.request_id ? item.request_id.slice(0, 8) + "..." : "Unavailable",
        item.previous_status || "New",
        item.new_status || "Unknown",
        item.reason || "No reason recorded",
        verifierNames[item.changed_by] || "Verifier",
        item.created_at
          ? new Date(item.created_at).toLocaleString()
          : "Unavailable"
      ];

      values.forEach((value, index) => {
        const cell = document.createElement("td");
        cell.className = "px-4 py-3 text-slate-600";

        if (index === 2) {
          const badge = document.createElement("span");
          badge.className =
            value === "Verified"
              ? "px-2 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-700"
              : value === "Rejected"
                ? "px-2 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-700"
                : "px-2 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700";
          badge.textContent = value;
          cell.appendChild(badge);
        } else {
          cell.textContent = value;
        }

        row.appendChild(cell);
      });

      tbody.appendChild(row);
    });

    table.appendChild(tbody);
    historyContainer.replaceChildren(table);
  }

  // Refresh all Verifier dashboard sections
  refreshBtn.addEventListener("click", async () => {
    await loadRequests();
    await loadVerifierViews();
    await loadRequestHistory();
  });

  // Refresh history independently
  const historyRefreshBtn = $("history-refresh-btn");
  if (historyRefreshBtn) {
    historyRefreshBtn.addEventListener("click", loadRequestHistory);
  }

  // Initial page load
  await loadRequests();
  await loadVerifierViews();
  await loadRequestHistory();

})();

