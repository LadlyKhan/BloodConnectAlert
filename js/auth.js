
(function () {
  const form = document.getElementById("signup-form");
  const btn = document.getElementById("signup-btn");
  const msg = document.getElementById("form-message");
  const roleSelect = document.getElementById("role");

  const ALLOWED_ROLES = ["Donor", "Requester", "Hospital", "Blood Bank"];

  function showMessage(text, isError) {
    msg.textContent = text;
    msg.className = "text-sm " +
      (isError ? "text-red-600" : "text-green-700");
    msg.hidden = false;
  }

  function reset() {
    btn.disabled = false;
    btn.textContent = "Sign up";
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const fullName = document.getElementById("full-name").value.trim();
    const email = document.getElementById("email").value.trim();
    const contact = document.getElementById("contact").value.trim();
    const password = document.getElementById("password").value;
    const role = roleSelect.value;

    const bloodGroup = role === "Donor"
      ? document.getElementById("blood-group").value
      : null;

    const alertConsent = role === "Donor"
      ? document.getElementById("alert-consent").checked
      : false;

    if (!fullName || !email || !password) {
      return showMessage("Please fill in all required fields.", true);
    }

    if (password.length < 8) {
      return showMessage("Password must be at least 8 characters.", true);
    }

    if (!ALLOWED_ROLES.includes(role)) {
      return showMessage("Please choose a valid role.", true);
    }

    if (role === "Donor" && !bloodGroup) {
      return showMessage("Please select your blood group.", true);
    }

    btn.disabled = true;
    btn.textContent = "Creating account...";

    try {
      const { data, error } =
        await window.supabaseClient.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              contact: contact || null,
              role,
              blood_group: bloodGroup,
              alert_consent: alertConsent
            }
          }
        });

      if (error) {
        reset();
        return showMessage(error.message, true);
      }

      if (!data.user) {
        reset();
        return showMessage(
          "Account creation could not be confirmed. Please try again.",
          true
        );
      }

      if (!data.session) {
        showMessage(
          "Account created successfully. Please confirm your email, then sign in.",
          false
        );
        reset();
        return;
      }

      showMessage("Account created. Redirecting...", false);


const dashboardRoutes = {
  "Donor": "donor-home.html",
  "Requester": "requester-home.html",
  "Hospital": "hospital-home.html",
  "Blood Bank": "bank-home.html"
};

const destination = dashboardRoutes[role];

if (!destination) {
  reset();
  return showMessage("Invalid account role. Please sign in.", true);
}

window.location.href = destination;

    } catch (error) {
      console.error("Sign-up error:", error);
      reset();
      showMessage(
        "Something went wrong. Please check your connection and try again.",
        true
      );
    }
  });
})();
