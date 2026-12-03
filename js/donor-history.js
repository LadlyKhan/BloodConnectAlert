
(async function () {
  const profile = await BCBoot.start({
    protect: true,
    roles: ["donor"],
    page: "donor-history"
  });

  if (!profile) return;

  const $ = id => document.getElementById(id);
  const list = $("history-list");
  const message = $("history-message");
  const refresh = $("refresh-history");

  function makeElement(tag, className, text) {
    const el = document.createElement(tag);
    el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  async function loadHistory() {
    refresh.disabled = true;
    list.replaceChildren(
      makeElement("p", "text-center py-8 text-slate-400", "Loading history...")
    );

    const { data, error } = await supabaseClient.rpc(
      "get_my_donor_alerts"
    );

    refresh.disabled = false;

    if (error) {
      list.replaceChildren(
        makeElement("p", "text-red-600 text-sm", error.message)
      );
      return;
    }

    const history = (data || []).filter(
      alert => alert.response_status !== "Pending"
    );

    if (history.length === 0) {
      list.replaceChildren(
        makeElement(
          "p",
          "text-center py-12 text-slate-400",
          "You have no previous alert responses yet."
        )
      );
      return;
    }

    list.replaceChildren();

    history.forEach(alert => {
      const card = makeElement(
        "article",
        "border border-slate-200 rounded-xl p-5"
      );

      const heading = makeElement(
        "h3",
        "font-bold text-slate-900 text-lg mb-3",
        (alert.blood_group || "Blood") + " Blood Request"
      );

      const details = makeElement(
        "div",
        "grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-600"
      );

      const fields = [
        ["Facility", alert.facility_name || "Not provided"],
        ["Address", alert.address || "Not provided"],
        ["Quantity", (alert.quantity ?? "—") + " " + (alert.quantity_unit || "")],
        ["Alert stage", alert.stage || "Not provided"],
        ["Required at", alert.required_at
          ? new Date(alert.required_at).toLocaleString()
          : "Not provided"]
      ];

      fields.forEach(([label, value]) => {
        const p = makeElement("p", "");
        p.appendChild(
          makeElement("span", "font-semibold text-slate-800", label + ": ")
        );
        p.appendChild(document.createTextNode(String(value)));
        details.appendChild(p);
      });

      const accepted = alert.response_status === "Accepted";

      const status = makeElement(
        "p",
        "mt-4 text-sm font-semibold " +
          (accepted ? "text-green-700" : "text-red-700"),
        "Your response: " + alert.response_status
      );

      card.append(heading, details, status);
      list.appendChild(card);
    });
  }

  refresh.addEventListener("click", loadHistory);
  await loadHistory();
})();
