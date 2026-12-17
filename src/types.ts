// ---------- Core schemas ----------

export const CATEGORIES = {
  top: ["t-shirt", "shirt", "sweater", "hoodie", "blouse", "tank top", "polo"],
  bottom: ["jeans", "trousers", "shorts", "skirt", "joggers"],
  onepiece: ["dress", "jumpsuit"],
  outerwear: ["jacket", "coat", "blazer", "cardigan", "vest"],
  footwear: ["sneakers", "boots", "loafers", "heels", "sandals"],
  accessory: ["bag", "hat", "belt", "scarf", "sunglasses", "jewelry"],
} as const;

export type Category = keyof typeof CATEGORIES;
export type Subcategory = (typeof CATEGORIES)[Category][number];

export const CATEGORY_LABEL: Record<Category, string> = {
  top: "Tops",
  bottom: "Bottoms",
  onepiece: "One-piece",
  outerwear: "Outerwear",
  footwear: "Footwear",
  accessory: "Accessories",
};

export type ColorTemperature = "warm" | "cool" | "neutral";
export type Tier = "low" | "medium" | "high";

export type ColorFamily =
  | "black" | "white" | "grey" | "beige" | "brown" | "red" | "pink" | "orange"
  | "yellow" | "green" | "olive" | "teal" | "blue" | "navy" | "purple" | "denim" | "metallic";

export const COLOR_FAMILIES: ColorFamily[] = [
  "black", "white", "grey", "beige", "brown", "navy", "denim", "blue", "teal",
  "green", "olive", "yellow", "orange", "red", "pink", "purple", "metallic",
];

export const NEUTRAL_FAMILIES: ColorFamily[] = ["black", "white", "grey", "beige", "brown", "navy", "denim"];

export interface Swatch {
  name: string;
  hex: string;
}

export interface ColorCode {
  dominant: Swatch & { family: ColorFamily };
  accents: Swatch[];
  temperature: ColorTemperature;
  lightness: Tier;
  saturation: Tier;
}

export type FitType = "oversized" | "relaxed" | "regular" | "slim" | "tailored" | "cropped";
export const FITS: FitType[] = ["oversized", "relaxed", "regular", "slim", "tailored", "cropped"];

export type Neckline =
  | "crew" | "v-neck" | "collared" | "button-down" | "turtleneck" | "hooded" | "scoop"
  | "square" | "boat" | "lapel" | "strapless" | "mock" | "none";
export const NECKLINES: Neckline[] = [
  "crew", "v-neck", "collared", "button-down", "turtleneck", "mock", "hooded", "scoop",
  "square", "boat", "lapel", "strapless", "none",
];

export type SleeveLength = "sleeveless" | "short" | "three-quarter" | "long" | "none";
export const SLEEVES: SleeveLength[] = ["sleeveless", "short", "three-quarter", "long", "none"];

export type Cut = "straight" | "wide-leg" | "tapered" | "skinny" | "bootcut" | "a-line" | "pencil" | "pleated" | "none";
export const CUTS: Cut[] = ["straight", "wide-leg", "tapered", "skinny", "bootcut", "a-line", "pencil", "pleated", "none"];

export interface ShapeProfile {
  fit: FitType;
  neckline: Neckline;
  sleeve: SleeveLength;
  cut: Cut;
  /** High-rise is relevant for proportion rules with cropped tops */
  highWaisted?: boolean;
}

export type PatternType =
  | "solid" | "striped" | "plaid" | "floral" | "graphic" | "polka-dot" | "houndstooth"
  | "camo" | "animal" | "knit" | "denim" | "leather" | "linen" | "suede" | "corduroy";
export const PATTERNS: PatternType[] = [
  "solid", "striped", "plaid", "floral", "graphic", "polka-dot", "houndstooth", "camo",
  "animal", "knit", "denim", "leather", "linen", "suede", "corduroy",
];
/** Patterns that read as "loud". Textures (knit, denim, leather...) are considered quiet. */
export const BOLD_PATTERNS: PatternType[] = ["plaid", "floral", "graphic", "camo", "animal", "houndstooth", "polka-dot"];
export const SUBTLE_PATTERNS: PatternType[] = ["striped"];

export type Season = "spring" | "summer" | "autumn" | "winter";
export const SEASONS: Season[] = ["spring", "summer", "autumn", "winter"];

/** 1 Loungewear/Athletic … 5 Formal */
export type Formality = 1 | 2 | 3 | 4 | 5;
export const FORMALITY_LABEL: Record<Formality, string> = {
  1: "Lounge / Athletic",
  2: "Casual",
  3: "Smart casual",
  4: "Business",
  5: "Formal",
};

export type Availability = "available" | "laundry" | "repair" | "stored";

export interface GarmentItem {
  id: string;
  name: string;
  category: Category;
  subcategory: Subcategory | string;
  color: ColorCode;
  shape: ShapeProfile;
  pattern: PatternType;
  /** Empty = all-season */
  seasons: Season[];
  formality: Formality;
  tags: string[];
  brand?: string;
  notes?: string;
  /** Data URL (processed image). Absent = illustrated card. */
  image?: string;
  /** Warmth 1 (very light) – 5 (heavy), used for weather filtering */
  warmth: 1 | 2 | 3 | 4 | 5;
  waterproof?: boolean;
  favorite: boolean;
  wearCount: number;
  lastWorn?: string; // yyyy-mm-dd
  availability: Availability;
  createdAt: string; // ISO
  aiSource?: "claude" | "gemini" | "heuristic" | "manual" | "sample";
}

export type Slot = "outerwear" | "top" | "bottom" | "footwear" | "accessory";
export const SLOTS: Slot[] = ["outerwear", "top", "bottom", "footwear", "accessory"];
export const SLOT_LABEL: Record<Slot, string> = {
  outerwear: "Outerwear",
  top: "Top",
  bottom: "Bottom / One-piece",
  footwear: "Footwear",
  accessory: "Accessory",
};

export type Occasion = "casual" | "work" | "night" | "sporty" | "cold-rainy";
export const OCCASIONS: { id: Occasion; label: string }[] = [
  { id: "casual", label: "Casual" },
  { id: "work", label: "Work / School" },
  { id: "night", label: "Night out" },
  { id: "sporty", label: "Sporty" },
  { id: "cold-rainy", label: "Rainy / Cold" },
];

export interface OutfitCombination {
  id: string;
  name: string;
  /** slot -> item id (bottom slot may hold a one-piece) */
  items: Partial<Record<Slot, string>>;
  occasion?: Occasion;
  tags: string[];
  notes?: string;
  score?: number;
  reasons?: string[];
  favorite: boolean;
  createdAt: string;
  /** yyyy-mm-dd dates on which this look was worn */
  wornOn: string[];
}

export interface WearLog {
  date: string; // yyyy-mm-dd
  outfitId?: string;
  itemIds: string[];
}

export type VisionProvider = "claude" | "gemini" | "offline";

export interface AISettings {
  provider: VisionProvider;
  claudeKey: string;
  claudeModel: string;
  geminiKey: string;
  geminiModel: string;
  removeBackground: boolean;
  /** On-device models (MediaPipe segmenter + classifier), no key needed */
  onDeviceModels?: boolean;
  /** Live camera: shoot automatically when the frame is sharp and steady */
  autoCapture?: boolean;
}

export interface WardrobeExport {
  app: "fynn";
  version: 1;
  exportedAt: string;
  items: GarmentItem[];
  outfits: OutfitCombination[];
  wearLog: WearLog[];
}
