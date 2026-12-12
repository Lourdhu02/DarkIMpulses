export const NAV = [
  { href: "/", label: "Today", match: (p: string) => p === "/" },
  { href: "/tracks/", label: "Tracks", match: (p: string) => p.startsWith("/tracks") || p.startsWith("/track/") || p.startsWith("/quiz") },
  { href: "/analytics/", label: "Analytics", match: (p: string) => p.startsWith("/analytics") },
  { href: "/history/", label: "History", match: (p: string) => p.startsWith("/history") || p.startsWith("/result") },
  { href: "/health/", label: "Health", match: (p: string) => p.startsWith("/health") },
  { href: "/settings/", label: "Settings", match: (p: string) => p.startsWith("/settings") },
] as const;
