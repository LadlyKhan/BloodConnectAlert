
window.BCSession = {
  async getSession() {
    const { data } = await window.supabaseClient.auth.getSession();
    return data.session;
  },

  async requireAuth() {
    const session = await this.getSession();

    if (!session) {
      window.location.href = "login.html";
      return null;
    }

    return session;
  },

  async signOut() {
    await window.supabaseClient.auth.signOut();
    window.location.href = "login.html";
  },

  ROLE_KEYS: {
    "Donor": "donor",
    "Requester": "requester",
    "Hospital": "hospital",
    "Blood Bank": "blood_bank",
    "Verifier": "verifier",
    "Admin": "admin"
  },

  async getProfile() {
    const session = await this.getSession();

    if (!session) return null;

    const { data, error } = await window.supabaseClient
      .from("profiles")
      .select("full_name, role")
      .eq("id", session.user.id)
      .maybeSingle();

    if (error || !data) {
      if (error) {
        console.error("Profile load failed:", error);
      }
      return null;
    }

    return {
      full_name: data.full_name,
      role: data.role,
      key: this.ROLE_KEYS[data.role]
    };
  }
};
