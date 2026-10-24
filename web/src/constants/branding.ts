/**
 * Aserona Brand & Identity Configuration
 *
 * Configurable brand tokens ensuring product identity can be updated
 * consistently across the application.
 */
export const BRAND = {
  name: "Aserona",
  tagline: "Essential supplies. Connected care.",
  category: "Healthcare Supply Coordination Platform",
  mission:
    "An intelligent healthcare supply coordination platform that helps healthcare facilities monitor medicine inventory, anticipate potential shortages, identify redistribution opportunities, coordinate procurement, and manage supply movements through accountable, traceable workflows.",
  supportEmail: "support@aserona.local",
  copyright: `© ${new Date().getFullYear()} Aserona. All rights reserved.`,
  version: "1.0.0",
} as const;
