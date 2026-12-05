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

  function addDeclineForm(card, alert, actions, acceptBtn, declineBtn) {
    const form = element(
      "form",
      "mt-4 rounded-xl border border-red-100 bg-red-50/60 p-4 space-y-3"
    );

    const label = element(
      "label",
      "block text-sm font-semibold text-slate-800",
      "Why are you declining this request?"
    );

    const reasonSelect = element(
      "select",
      "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
    );
    reasonSelect.required = true;
    reasonSelect.add(new Option("Select a reason", ""));

    [
      "I am not available at the required time",
      "The hospital or collection location is too far away",
      "I cannot travel to the facility",
      "I have already donated recently",
      "I am temporarily unable to donate",
      "Personal or family commitment",
      "Other reason"
    ].forEach(reason => reasonSelect.add(new Option(reason, reason)));

    const detailsLabel = element(
      "label",
      "block text-sm font-medium text-slate-700",
      "Additional details (optional)"
    );
    const details = element(
      "textarea",
      "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
    );
    details.rows = 2;
    details.maxLength = 180;
    details.placeholder = "You do not need to share private medical details.";
    detailsLabel.appendChild(details);

    const help = element(
      "p",
      "text-xs text-slate-500",
      "Your reason will be recorded with this alert so the coordinator can understand the response. Declining an alert does not lower your reliability level."
    );

    const errorText = element("p", "hidden text-sm text-red-700");
    const buttonRow = element("div", "flex flex-wrap gap-2");
    const confirmBtn = element(
      "button",
      "rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50",
      "Confirm decline"
    );
    confirmBtn.type = "submit";
    const cancelBtn = element(
      "button",
      "rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50",
      "Cancel"
    );
    cancelBtn.type = "button";

    cancelBtn.addEventListener("click", () => form.remove());

    form.addEventListener("submit", async event => {
      event.preventDefault();
      const selectedReason = reasonSelect.value.trim();
      if (!selectedReason) {
        errorText.textContent = "Please select a reason before declining.";
        errorText.classList.remove("hidden");
        return;
      }

      const extraDetails = details.value.trim();
      const reason = extraDetails
        ? selectedReason + " — " + extraDetails
        : selectedReason;

      confirmBtn.disabled = true;
      cancelBtn.disabled = true;
      confirmBtn.textContent = "Saving response...";

      await respond("Declined", reason, alert, acceptBtn, declineBtn);
    });

    buttonRow.append(confirmBtn, cancelBtn);
    form.append(label, reasonSelect, detailsLabel, help, errorText, buttonRow);
    actions.insertAdjacentElement("afterend", form);
    reasonSelect.focus();
  }

  async function loadAlerts() {
    refreshBtn.disabled = true;
    container.replaceChildren(
      element("p", "text-center py-8 text-slate-400", "Loading alerts...")
    );

    const { data, error } = await supabaseClient.rpc("get_my_donor_alerts");
    refreshBtn.disabled = false;

    if (error) {
      container.replaceChildren(element("p", "text-red-600 text-sm", error.message));
      showMessage("Could not load your alerts.", true);
      return;
    }

    const alerts = data || [];
    $("pending-alert-count").textContent =
      alerts.filter(a => a.response_status === "Pending").length;

    // The alert list RPC predates the response_reason column. Load only the
    // current donor's visible alert reasons through the existing RLS policy.
    const alertIds = alerts.map(a => a.alert_id).filter(Boolean);
    if (alertIds.length) {
      const { data: reasonRows, error: reasonError } = await supabaseClient
        .from("alerts")
        .select("id, response_reason")
        .in("id", alertIds);

      if (!reasonError) {
        const reasonMap = new Map((reasonRows || []).map(row => [row.id, row.response_reason]));
        alerts.forEach(alert => {
          alert.response_reason = reasonMap.get(alert.alert_id) || null;
        });
      } else {
        console.warn("Could not load saved alert response reasons:", reasonError.message);
      }
    }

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
    alerts.forEach(alert => container.appendChild(createAlertCard(alert)));
  }

  async function respond(decision, reason, alert, acceptBtn, declineBtn) {
    acceptBtn.disabled = true;
    declineBtn.disabled = true;

    const { error } = await supabaseClient.rpc(
      "respond_to_donor_alert_with_reason",
      {
        p_alert_id: alert.alert_id,
        p_decision: decision,
        p_reason: reason || null
      }
    );

    if (error) {
      showMessage("Your response could not be saved: " + error.message, true);
      acceptBtn.disabled = false;
      declineBtn.disabled = false;
      const existingForm = acceptBtn.parentElement?.nextElementSibling;
      if (existingForm && existingForm.tagName === "FORM") {
        const submitButton = existingForm.querySelector('button[type="submit"]');
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.textContent = "Confirm decline";
        }
        const cancelButton = existingForm.querySelector('button[type="button"]');
        if (cancelButton) cancelButton.disabled = false;
      }
      return;
    }

    showMessage(
      decision === "Accepted"
        ? "You accepted the blood request. The coordinator can now see your response."
        : "You declined the blood request. Your reason has been recorded."
    );

    await loadAlerts();
  }

  function createAlertCard(alert) {
    const card = element("article", "border border-slate-200 rounded-xl p-5");
    const header = element(
      "div",
      "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4"
    );
    const title = element("h3", "text-lg font-bold text-slate-900", alert.blood_group + " Blood Needed");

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

    const details = element("div", "grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-600 mb-5");
    const fields = [
      ["Facility", alert.facility_name || "Not provided"],
      ["Address", alert.address || "Not provided"],
      ["Quantity", alert.quantity + " " + alert.quantity_unit],
      ["Required at", alert.required_at ? new Date(alert.required_at).toLocaleString() : "Not provided"],
      ["Alert stage", alert.stage || "Initial"]
    ];
    fields.forEach(([label, value]) => {
      const item = element("p", "");
      item.append(element("span", "font-semibold text-slate-800", label + ": "));
      item.appendChild(document.createTextNode(String(value)));
      details.appendChild(item);
    });

    const status = element(
      "p",
      "text-sm font-semibold mb-2",
      "Response: " + alert.response_status
    );
    if (alert.response_status === "Declined" && alert.response_reason) {
      const reason = element(
        "p",
        "mb-4 rounded-lg border border-amber-100 bg-amber-50 px-3 py-2 text-sm text-amber-800",
        "Your decline reason: " + alert.response_reason
      );
      card.append(header, details, status, reason);
    } else {
      card.append(header, details, status);
    }

    const actions = element("div", "flex flex-wrap gap-3");
    if (alert.response_status === "Pending") {
      const acceptBtn = element(
        "button",
        "px-4 py-2 rounded-lg bg-green-700 text-white text-sm font-semibold hover:bg-green-800 disabled:opacity-50",
        "Accept Request"
      );
      acceptBtn.type = "button";

      const declineBtn = element(
        "button",
        "px-4 py-2 rounded-lg border border-red-200 text-red-700 text-sm font-semibold hover:bg-red-50 disabled:opacity-50",
        "Decline"
      );
      declineBtn.type = "button";

      acceptBtn.addEventListener("click", () =>
        respond("Accepted", null, alert, acceptBtn, declineBtn)
      );
      declineBtn.addEventListener("click", () => {
        declineBtn.disabled = true;
        addDeclineForm(card, alert, actions, acceptBtn, declineBtn);
        declineBtn.disabled = false;
      });
      actions.append(acceptBtn, declineBtn);
      card.appendChild(actions);
    }

    return card;
  }

  refreshBtn.addEventListener("click", loadAlerts);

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
