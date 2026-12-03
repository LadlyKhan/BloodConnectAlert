
(async function () {
  const profile = await BCBoot.start({
    protect: true,
    roles: ["donor"],
    page: "donor-profile"
  });

  if (!profile) return;

  const $ = id => document.getElementById(id);
  const user = (await BCSession.getSession()).user;

  const { data: account, error: accountError } =
    await supabaseClient
      .from("profiles")
      .select("full_name, contact, role")
      .eq("id", user.id)
      .maybeSingle();

  const { data: donor, error: donorError } =
    await supabaseClient
      .from("donors")
      .select("blood_group, availability, alert_consent, reliability_level")
      .eq("profile_id", user.id)
      .maybeSingle();

  if (accountError || donorError) {
    $("profile-message").textContent =
      "Could not load profile: " +
      (accountError || donorError).message;
    $("profile-message").className = "text-sm text-red-600 mb-4";
    return;
  }

  if (!account) {
    $("profile-message").textContent =
      "Your account profile could not be found.";
    return;
  }

  $("profile-name").textContent = account.full_name || "Donor";
  $("profile-full-name").textContent = account.full_name || "Not provided";
  $("profile-contact").textContent = account.contact || "Not provided";
  $("profile-role").textContent = account.role || "Donor";

  if (donor) {
    $("profile-blood-group").textContent =
      donor.blood_group || "Not provided";

    $("profile-availability").textContent =
      donor.availability || "Not provided";

    $("profile-consent").textContent =
      donor.alert_consent ? "Enabled" : "Disabled";

    $("profile-reliability").textContent =
      donor.reliability_level || "Not assigned";
  } else {
    $("profile-message").textContent =
      "Your account exists, but donor registration details were not found.";
    $("profile-message").className = "text-sm text-amber-700 mb-4";
  }
})();
