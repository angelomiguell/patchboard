// Preset card backgrounds for the Share PnL card. "default" matches the
// card's original hardcoded gradient. All presets are plain CSS gradients
// (no external assets) so they work offline and need no CORS handling for
// html2canvas export.
export const BACKGROUND_PRESETS = [
  {
    id: "default",
    label: "Midnight",
    css: "radial-gradient(circle at 85% 15%, rgba(255,255,255,0.08), transparent 45%), linear-gradient(135deg, #0B1740 0%, #17318F 55%, #2447D6 100%)",
  },
  {
    id: "emerald",
    label: "Emerald",
    css: "radial-gradient(circle at 85% 15%, rgba(255,255,255,0.08), transparent 45%), linear-gradient(135deg, #052E1F 0%, #0D6B45 55%, #17B374 100%)",
  },
  {
    id: "sunset",
    label: "Sunset",
    css: "radial-gradient(circle at 85% 15%, rgba(255,255,255,0.1), transparent 45%), linear-gradient(135deg, #4A0D1F 0%, #B3193F 55%, #F6743C 100%)",
  },
  {
    id: "violet",
    label: "Violet",
    css: "radial-gradient(circle at 85% 15%, rgba(255,255,255,0.08), transparent 45%), linear-gradient(135deg, #22103F 0%, #5B2A9E 55%, #9A5CF0 100%)",
  },
  {
    id: "crimson",
    label: "Crimson",
    css: "radial-gradient(circle at 85% 15%, rgba(255,255,255,0.08), transparent 45%), linear-gradient(135deg, #33060B 0%, #8E1424 55%, #D62E45 100%)",
  },
  {
    id: "slate",
    label: "Slate",
    css: "radial-gradient(circle at 85% 15%, rgba(255,255,255,0.06), transparent 45%), linear-gradient(135deg, #14151A 0%, #2B2E38 55%, #454A59 100%)",
  },
];
