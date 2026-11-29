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
    setTimeout(() => { window.location.href = "index.html"; }, 800);
  });
})();