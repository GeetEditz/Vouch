import "server-only";

export const serverEnv = {
  get supabaseSecretKey() {
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!key) throw new Error("Missing SUPABASE_SECRET_KEY (see .env.example).");
    return key;
  },
  get adminEmails() {
    return (process.env.ADMIN_EMAILS ?? "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
  },
  googleAuthEnabled: process.env.GOOGLE_AUTH_ENABLED === "true",
  /** One-click sign-in as the seeded user. Never available in production builds. */
  demoLoginEnabled:
    process.env.NODE_ENV !== "production" && process.env.ENABLE_DEMO_LOGIN === "true",
};
