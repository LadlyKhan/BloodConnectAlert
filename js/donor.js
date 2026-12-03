
(async function () {
  const profile = await BCBoot.start({
    protect: true,
    roles: ["donor"],
    page: "donor-home"
  });

  if (!profile) return;

  const $ = (id) => document.getElementById(id);

  const container = $("donor-alert-list");
  const message = $("donor-message");
  const refreshBtn = $("refresh-alerts");

  function showMessage(text, isError = false) {
    message.textContent = text;
    message.className = isError
      ? "text-sm text-red-600 mb-4"
      : "text-sm text-green-700 mb-4";
  }

  function element(tag, className, text) {
    const el = document.createElement(tag);
    el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  async function loadAlerts() {
    refreshBtn.disabled = true;
    container.replaceChildren(
      element("p", "text-center py-8 text-slate-400", "Loading alerts...")
    );

    const { data, error } = await supabaseClient.rpc(
      "get_my_donor_alerts"
    );

    refreshBtn.disabled = false;

    if (error) {
      container.replaceChildren(
        element("p", "text-red-600 text-sm", error.message)
      );
      showMessage("Could not load your alerts.", true);
      return;
    }

    const alerts = data || [];

    $("pending-alert-count").textContent =
      alerts.filter(a => a.response_status === "Pending").length;

    if (alerts.length === 0) {
      container.replaceChildren(
        element(
          "div",
          "text-center py-12 text-slate-400",
          "You don't have any blood alerts yet. New compatible requests will appear here."
        )
      );
      return;
    }

    container.replaceChildren();

    alerts.forEach(alert => {
      container.appendChild(createAlertCard(alert));
    });
  }

  function createAlertCard(alert) {
    const card = element(
      "article",
      "border border-slate-200 rounded-xl p-5"
    );

    const header = element(
      "div",
      "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4"
    );

    const title = element(
      "h3",
      "text-lg font-bold text-slate-900",
      alert.blood_group + " Blood Needed"
    );

    const urgencyClass = {
      Critical: "bg-red-100 text-red-700",
      Urgent: "bg-amber-100 text-amber-700",
      Normal: "bg-blue-100 text-blue-700"
    };

    const urgency = element(
      "span",
      "px-3 py-1 rounded-full text-xs font-semibold " +
        (urgencyClass[alert.urgency] || "bg-slate-100 text-slate-700"),
      alert.urgency
    );

    header.append(title, urgency);

    const details = element(
      "div",
      "grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-600 mb-5"
    );

    const fields = [
      ["Facility", alert.facility_name || "Not provided"],
      ["Address", alert.address || "Not provided"],
      ["Quantity", alert.quantity + " " + alert.quantity_unit],
      ["Required at", new Date(alert.required_at).toLocaleString()],
      ["Alert stage", alert.stage]
    ];

    fields.forEach(([label, value]) => {
      const item = element("p", "");
      item.appendChild(
        element("span", "font-semibold text-slate-800", label + ": ")
      );
      item.appendChild(document.createTextNode(String(value)));
      details.appendChild(item);
    });

    const status = element(
      "p",
      "text-sm font-semibold mb-4",
      "Response: " + alert.response_status
    );

    const actions = element("div", "flex flex-wrap gap-3");

    if (alert.response_status === "Pending") {
      const acceptBtn = element(
        "button",
        "px-4 py-2 rounded-lg bg-green-700 text-white text-sm font-semibold hover:bg-green-800 disabled:opacity-50",
        "Accept Request"
      );

      const declineBtn = element(
        "button",
        "px-4 py-2 rounded-lg border border-red-200 text-red-700 text-sm font-semibold hover:bg-red-50 disabled:opacity-50",
        "Decline"
      );

      async function respond(decision) {
        acceptBtn.disabled = true;
        declineBtn.disabled = true;

        const { error } = await supabaseClient.rpc(
          "respond_to_donor_alert",
          {
            p_alert_id: alert.alert_id,
            p_decision: decision
          }
        );

        if (error) {
          showMessage(error.message, true);
          acceptBtn.disabled = false;
          declineBtn.disabled = false;
          return;
        }

        showMessage(
          decision === "Accepted"
            ? "You accepted the blood request."
            : "You declined the blood request."
        );

        await loadAlerts();
      }

      acceptBtn.addEventListener("click", () => respond("Accepted"));
      declineBtn.addEventListener("click", () => respond("Declined"));

      actions.append(acceptBtn, declineBtn);
    } else {
      status.className = "text-sm font-semibold text-green-700 mb-4";
    }

    card.append(header, details, status, actions);

    return card;
  }

  refreshBtn.addEventListener("click", loadAlerts);

  // Load the donor's blood group for the dashboard.
  const { data: donor, error: donorError } = await supabaseClient
    .from("donors")
    .select("blood_group")
    .eq("profile_id", (await BCSession.getSession()).user.id)
    .maybeSingle();

  if (donorError) {
    showMessage("Could not load donor profile: " + donorError.message, true);
  } else if (donor) {
    $("donor-blood-group").textContent = donor.blood_group;
  }

  await loadAlerts();
})();
