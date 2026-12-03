// India's own crafts as one-colour repeat patterns (drawn by assets/natural.js in the theme's colour): a page background
// (Theme → Background, html[data-pattern]) and a section's still pattern (assets/fx.js).
export const INDIAN_PATTERNS: [string, string][] = [
  ["blockprint", "Block print (Jaipur buti)"], ["madhubani", "Madhubani fish and borders"], ["warli", "Warli dancers"], ["kolam", "Kolam dots and loops"],
  ["paisley", "Paisley (buta)"], ["jaali", "Jaali lattice"], ["temple", "Temple arches"], ["truckart", "Truck art"], ["bandhani", "Bandhani dots"],
];
/** Background options with the Indian art patterns after the natural ones. */
export const withIndianPatterns = (options: [string, string][]): [string, string][] => [...options, ...INDIAN_PATTERNS.map(([k, n]) => [k, "Indian · " + n] as [string, string])];
