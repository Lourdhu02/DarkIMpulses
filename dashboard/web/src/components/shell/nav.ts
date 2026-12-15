export const NAV = [
  { href: "/", label: "Today", match: (p: string) => p === "/" },
  { href: "/work/", label: "Work", match: (p: string) => p.startsWith("/work") || p.startsWith("/item") },
  { href: "/tracks/", label: "Quizzes", match: (p: string) => p.startsWith("/tracks") || p.startsWith("/track/") || p.startsWith("/quiz") },
  { href: "/rewards/", label: "Rewards", match: (p: string) => p.startsWith("/rewards") },
  { href: "/analytics/", label: "Analytics", match: (p: string) => p.startsWith("/analytics") },
  { href: "/history/", label: "History", match: (p: string) => p.startsWith("/history") || p.startsWith("/result") },
  { href: "/profile/", label: "Profile", match: (p: string) => p.startsWith("/profile") },
  { href: "/health/", label: "Health", match: (p: string) => p.startsWith("/health") },
  { href: "/settings/", label: "Settings", match: (p: string) => p.startsWith("/settings") },
] as const;
