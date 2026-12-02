
window.BCBoot = {
  // protect: true redirects signed-out visitors to login.html
  // roles: restricts access to selected roles
  // page: controls the active navigation highlight

  async start(opts = {}) {
    const profile = await BCSession.getProfile();

    if (!profile || !profile.key) {
      if (opts.protect) {
        window.location.href = "login.html";
        return null;
      }

      BC.renderShell({});
      return null;
    }

    if (opts.roles && !opts.roles.includes(profile.key)) {
      window.location.href = "index.html";
      return null;
    }

    BC.renderShell({
      role: profile.key,
page: opts.page || (profile.key === "blood_bank" ? "bank-home" : profile.key + "-home"),      userName: profile.full_name
    });

    return profile;
  }
};
