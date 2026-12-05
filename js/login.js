(function () {
  const form = document.getElementById("login-form");
  const btn = document.getElementById("login-btn");
  const msg = document.getElementById("form-message");

  function showMessage(text, isError) {
    msg.textContent = text;
    msg.className = "text-sm " + (isError ? "text-red-600" : "text-green-700");
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    if (!email || !password) {
      return showMessage("Please enter your email and password.", true);
    }

    btn.disabled = true;
    btn.textContent = "Signing in...";

    const { data, error } = await window.supabaseClient.auth.signInWithPassword({
      email: email,
      password: password
    });

    if (error) {
      btn.disabled = false;
      btn.textContent = "Sign in";
      return showMessage(error.message, true);
    }

   
showMessage("Signed in. Redirecting...", false);

const { data: profile, error: profileError } =
  await window.supabaseClient
    .from("profiles")
    .select("role, account_status")
    .eq("id", data.user.id)
    .single();

if (profileError || !profile) {
  await window.supabaseClient.auth.signOut();
  btn.disabled = false;
  btn.textContent = "Sign in";
  return showMessage(
    "Could not load your account profile. Please try again.",
    true
  );
}

const dashboardRoutes = {
  "Donor": "donor-home.html",
  "Requester": "requester-home.html",
  "Hospital": "hospital-home.html",
  "Blood Bank": "bank-home.html",
  "Verifier": "verifier-home.html",
  "Admin": "admin-home.html"
};

const destination = dashboardRoutes[profile.role];

if (!destination) {
  await window.supabaseClient.auth.signOut();
  btn.disabled = false;
  btn.textContent = "Sign in";
  return showMessage("Your account has an unsupported role.", true);
}

if (profile.account_status !== "Active") {
  await window.supabaseClient.auth.signOut();
  btn.disabled = false;
  btn.textContent = "Sign in";
  return showMessage(
    "Your account is not active. Please contact the administrator.",
    true
  );
}
window.location.href = destination;

  });
})();