/**
 * Feature flags. Everything is off unless PostHog says otherwise, including when
 * it is unreachable or not configured.
 */
export const FLAGS = ["ai_mode_beta", "new_onboarding"] as const;
export type Flag = (typeof FLAGS)[number];
