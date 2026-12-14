const NAMED_FASHION_COLORS = {
  "navy blue": "#1B2A4A",
  navy: "#1B2A4A",
  "midnight blue": "#172554",
  "royal blue": "#1D4ED8",
  "sky blue": "#38BDF8",
  "baby blue": "#7DD3FC",
  "powder blue": "#93C5FD",
  "ice blue": "#BAE6FD",
  "steel blue": "#4682B4",
  "denim blue": "#3B5998",
  denim: "#3B5998",
  blue: "#2563EB",
  teal: "#0D9488",
  turquoise: "#06B6D4",
  cyan: "#0891B2",
  aqua: "#22D3EE",

  black: "#111827",
  "jet black": "#090D16",
  onyx: "#18181B",
  charcoal: "#374151",
  slate: "#475569",
  graphite: "#4B5563",
  grey: "#9CA3AF",
  gray: "#9CA3AF",
  "dark grey": "#4B5563",
  "dark gray": "#4B5563",
  "light grey": "#D1D5DB",
  "light gray": "#D1D5DB",
  "heather grey": "#9CA3AF",
  ash: "#B2BEB5",
  silver: "#C0C0C0",

  white: "#FFFFFF",
  "pure white": "#FFFFFF",
  "off white": "#F8F5F0",
  "off-white": "#F8F5F0",
  ivory: "#FFFFF0",
  cream: "#F5F0E6",
  ecru: "#E8DFCA",
  pearl: "#F3EFEA",
  oatmeal: "#D8CCB8",
  sand: "#D2B48C",
  beige: "#D9C5A3",
  nude: "#E3BC9A",
  taupe: "#8B7D6B",
  khaki: "#BDB76B",
  tan: "#C19A6B",
  camel: "#C19A6B",
  caramel: "#AF6E4D",
  brown: "#6B4423",
  "dark brown": "#3E2723",
  chocolate: "#4A2511",
  coffee: "#5C3A21",
  mocha: "#7B5B4C",

  maroon: "#800000",
  burgundy: "#722F37",
  wine: "#671E2E",
  crimson: "#991B1B",
  bordeaux: "#5C0120",
  oxblood: "#4A0404",
  red: "#DC2626",
  scarlet: "#EF4444",
  cherry: "#9F1239",
  rust: "#B7410E",
  terracotta: "#C2593F",
  coral: "#FB7185",
  peach: "#FDBA74",
  orange: "#EA580C",
  burntorange: "#C2410C",
  "burnt orange": "#C2410C",

  yellow: "#EAB308",
  mustard: "#CA8A04",
  gold: "#C9A24B",
  lemon: "#FDE047",

  green: "#15803D",
  "forest green": "#14532D",
  "bottle green": "#093A2A",
  emerald: "#047857",
  "emerald green": "#047857",
  olive: "#556B2F",
  "olive green": "#556B2F",
  "army green": "#4B5320",
  sage: "#84A98C",
  "sage green": "#84A98C",
  mint: "#6EE7B7",
  "mint green": "#6EE7B7",
  pistachio: "#93C572",
  lime: "#65A30D",

  pink: "#EC4899",
  "baby pink": "#F9A8D4",
  "light pink": "#FBCFE8",
  "dusty pink": "#D88C9A",
  blush: "#E8A598",
  "blush pink": "#E8A598",
  rose: "#E11D48",
  "hot pink": "#DB2777",
  magenta: "#C026D3",
  fuchsia: "#D946EF",

  purple: "#7E22CE",
  violet: "#6D28D9",
  lavender: "#C4B5FD",
  lilac: "#C084FC",
  plum: "#6B2146",
  mauve: "#B784A7",
};

const HEX_OR_CSS_COLOR_RE = /^(#[0-9a-fA-F]{3,8}|rgb\(|rgba\(|hsl\(|hsla\()/;

export function resolveColorHex(colorName = "", colorCode = "") {
  const trimmedCode = String(colorCode ?? "").trim();
  if (trimmedCode && HEX_OR_CSS_COLOR_RE.test(trimmedCode)) {
    return trimmedCode;
  }

  const normalized = String(colorName ?? "")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");

  if (!normalized || normalized === "default") {
    return "#800000";
  }

  if (NAMED_FASHION_COLORS[normalized]) {
    return NAMED_FASHION_COLORS[normalized];
  }

  // Partial word fallback (e.g., "Dark Navy Blue" -> "navy blue" -> "navy" -> "blue")
  for (const [key, hex] of Object.entries(NAMED_FASHION_COLORS)) {
    if (key.includes(" ") && normalized.includes(key)) {
      return hex;
    }
  }
  const words = normalized.split(" ");
  for (let i = words.length - 1; i >= 0; i -= 1) {
    if (NAMED_FASHION_COLORS[words[i]]) {
      return NAMED_FASHION_COLORS[words[i]];
    }
  }

  return "#800000";
}

export function getDefaultReviewCount(product) {
  const actual = Number(product?.totalReviews ?? product?.reviewCount ?? 0);
  if (actual > 0) return actual;
  const seed = String(product?._id || product?.slug || product?.name || "bera");
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 1000;
  }
  return 14 + (hash % 19); // Deterministic 14–32 reviews per product
}
