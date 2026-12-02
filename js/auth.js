
(function () {
  const form = document.getElementById("signup-form");
  const btn = document.getElementById("signup-btn");
  const msg = document.getElementById("form-message");
  const roleSelect = document.getElementById("role");

  const ALLOWED_ROLES = ["Donor", "Requester", "Hospital", "Blood Bank"];

  const URL_ROLES = {
    donor: "Donor",
    requester: "Requester",
    hospital: "Hospital",
    bank: "Blood Bank",
    blood_bank: "Blood Bank"
  };

  const requestedRole = new URLSearchParams(window.location.search)
    .get("role");

  if (requestedRole && URL_ROLES[requestedRole.toLowerCase()]) {
    roleSelect.value = URL_ROLES[requestedRole.toLowerCase()];
  }

  function showMessage(text, isError) {
    msg.textContent = text;
    msg.className = "text-sm " + (isError ? "text-red-600" : "text-green-700");
  }

  function reset() {
    btn.disabled = false;
    btn.textContent = "Sign up";
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const fullName = document.getElementById("full-name").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const role = roleSelect.value;

    if (!fullName || !email || !password) {
      return showMessage("Please fill in all fields.", true);
    }

    if (password.length < 8) {
      return showMessage("Password must be at least 8 characters.", true);
    }

    if (!ALLOWED_ROLES.includes(role)) {
      return showMessage("Please choose a valid role.", true);
    }

    btn.disabled = true;
    btn.textContent = "Creating account...";

    try {
      const { data, error } = await window.supabaseClient.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName }
        }
      });

      if (error) {
        reset();
        return showMessage(error.message, true);
      }

      if (!data.session) {
        reset();
        return showMessage(
          "Account created. Please confirm your email, then sign in.",
          false
        );
      }

      const { error: profileError } = await window.supabaseClient
        .from("profiles")
        .insert({
          id: data.user.id,
          full_name: fullName,
          role: role
        });

      if (profileError) {
        console.error("Profile creation failed:", profileError);
        reset();
        return showMessage(
          "Your account was created, but saving your profile failed: " +
          profileError.message,
          true
        );
      }

      showMessage("Account created. Redirecting...", false);

      setTimeout(() => {
        window.location.href = "index.html";
      }, 800);

    } catch (error) {
      console.error("Sign-up error:", error);
      reset();
      showMessage("Something went wrong. Please try again.", true);
    }
  });
})();
