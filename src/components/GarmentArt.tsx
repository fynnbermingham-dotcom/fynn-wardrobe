import { useId } from "react";
import type { GarmentItem } from "../types";
import { hslOf, shade } from "../lib/color";

/** Flat-lay vector illustration for items without a photo (used for the sample wardrobe). */

const TEE = "M30 18 L42 14 Q50 20 58 14 L70 18 L86 32 L77 42 L70 37 L70 86 L30 86 L30 37 L23 42 L14 32 Z";
const TANK = "M36 14 L42 14 Q50 30 58 14 L64 14 Q63 30 68 38 L68 86 L32 86 L32 38 Q37 30 36 14 Z";
const LONGSLEEVE = "M30 18 L42 14 Q50 20 58 14 L70 18 L82 30 L90 78 L80 80 L72 44 L70 86 L30 86 L28 44 L20 80 L10 78 L18 30 Z";
const HOODIE = "M30 20 L38 16 Q36 4 50 4 Q64 4 62 16 L70 20 L82 32 L90 80 L80 82 L72 46 L72 88 L28 88 L28 46 L20 82 L10 80 L18 32 Z";
const PANTS = "M30 8 L70 8 L74 92 L56 92 L50 36 L44 92 L26 92 Z";
const WIDEPANTS = "M32 8 L68 8 L80 92 L56 92 L50 38 L44 92 L20 92 Z";
const SKINNY = "M32 8 L68 8 L66 92 L54 92 L50 36 L46 92 L34 92 Z";
const SHORTS = "M28 22 L72 22 L76 66 L54 68 L50 44 L46 68 L24 66 Z";
const SKIRT = "M34 12 L66 12 L80 88 L20 88 Z";
const PLEATSKIRT = "M34 12 L66 12 L82 88 L18 88 Z";
const DRESS = "M38 6 L44 6 Q50 14 56 6 L62 6 L64 32 L60 38 L82 92 L18 92 L40 38 L36 32 Z";
const JUMPSUIT = "M34 8 L42 8 Q50 16 58 8 L66 8 L68 40 L72 92 L56 92 L50 52 L44 92 L28 92 L32 40 Z";
const COAT = "M30 12 L42 8 L50 30 L58 8 L70 12 L82 26 L90 82 L80 84 L72 44 L72 94 L28 94 L28 44 L20 84 L10 82 L18 26 Z";
const JACKET = "M30 16 L42 12 L50 32 L58 12 L70 16 L82 30 L90 76 L80 78 L72 44 L72 80 L28 80 L28 44 L20 78 L10 76 L18 30 Z";
const VEST = "M34 14 L44 12 L50 34 L56 12 L66 14 Q64 30 70 38 L70 80 L30 80 L30 38 Q36 30 34 14 Z";

function shapeFor(i: GarmentItem): { d: string; extra?: (ink: string, acc: string) => JSX.Element } {
  const s = i.subcategory;
  switch (s) {
    case "t-shirt":
    case "polo":
      return { d: TEE, extra: (ink) => <path d="M42 14 Q50 22 58 14" fill="none" stroke={ink} strokeWidth="1.4" /> };
    case "tank top":
      return { d: TANK };
    case "blouse":
      return { d: LONGSLEEVE, extra: (ink) => <path d="M42 14 L50 30 L58 14" fill="none" stroke={ink} strokeWidth="1.2" /> };
    case "shirt":
      return {
        d: LONGSLEEVE,
        extra: (ink) => (
          <g stroke={ink} strokeWidth="1.2" fill="none">
            <path d="M42 14 L46 22 L50 18 L54 22 L58 14" />
            <path d="M50 20 L50 86" />
            {[30, 42, 54, 66, 78].map((y) => <circle key={y} cx="52.5" cy={y} r="0.9" fill={ink} />)}
          </g>
        ),
      };
    case "sweater":
      return {
        d: LONGSLEEVE,
        extra: (ink) => (
          <g stroke={ink} strokeWidth="1" fill="none" opacity="0.8">
            <path d="M42 14 Q50 22 58 14" strokeWidth="2.5" />
            <path d="M30 82 L70 82" strokeWidth="3" strokeDasharray="1 1.4" />
            <path d="M11 74 L20 76 M80 76 L89 74" strokeWidth="3" />
          </g>
        ),
      };
    case "hoodie":
      return {
        d: HOODIE,
        extra: (ink) => (
          <g stroke={ink} strokeWidth="1.2" fill="none">
            <path d="M38 16 Q50 26 62 16" />
            <path d="M46 22 L45 34 M54 22 L55 34" />
            <path d="M36 62 L64 62 L60 76 L40 76 Z" />
          </g>
        ),
      };
    case "jeans":
    case "trousers":
    case "joggers": {
      const d = i.shape.cut === "wide-leg" || i.shape.cut === "bootcut" ? WIDEPANTS : i.shape.cut === "skinny" ? SKINNY : PANTS;
      return {
        d,
        extra: (ink) => (
          <g stroke={ink} strokeWidth="1.1" fill="none">
            <path d="M30 14 L70 14" />
            {s === "jeans" && <path d="M34 14 Q36 24 44 22 M66 14 Q64 24 56 22" />}
            {s === "trousers" && <path d="M40 16 L38 90 M60 16 L62 90" opacity="0.45" />}
            {s === "joggers" && <path d="M27 88 L45 88 M55 88 L73 88" strokeWidth="3" />}
          </g>
        ),
      };
    }
    case "shorts":
      return { d: SHORTS, extra: (ink) => <path d="M28 28 L72 28" stroke={ink} strokeWidth="1.1" /> };
    case "skirt":
      return {
        d: i.shape.cut === "pleated" ? PLEATSKIRT : SKIRT,
        extra: (ink) => (
          <g stroke={ink} strokeWidth="1" fill="none">
            <path d="M34 18 L66 18" />
            {i.shape.cut === "pleated" && [26, 34, 42, 50, 58, 66, 74].map((x) => <path key={x} d={`M${50 + (x - 50) * 0.35} 18 L${x} 88`} opacity="0.5" />)}
          </g>
        ),
      };
    case "dress":
      return { d: DRESS, extra: (ink) => <path d="M38 36 Q50 40 62 36" stroke={ink} fill="none" strokeWidth="1" /> };
    case "jumpsuit":
      return { d: JUMPSUIT, extra: (ink) => <path d="M32 40 L68 40" stroke={ink} strokeWidth="1.2" /> };
    case "coat":
      return {
        d: COAT,
        extra: (ink) => (
          <g stroke={ink} strokeWidth="1.2" fill="none">
            <path d="M42 8 L40 22 L46 26 L50 30 M58 8 L60 22 L54 26 L50 30" />
            <path d="M50 30 L50 94" />
            {[44, 58, 72].map((y) => <circle key={y} cx="46" cy={y} r="1.2" fill={ink} />)}
            <path d="M33 64 L41 64 M59 64 L67 64" />
          </g>
        ),
      };
    case "blazer":
    case "jacket":
    case "cardigan":
      return {
        d: JACKET,
        extra: (ink) => (
          <g stroke={ink} strokeWidth="1.2" fill="none">
            {s !== "cardigan" && <path d="M42 12 L39 26 L45 30 L50 32 M58 12 L61 26 L55 30 L50 32" />}
            <path d="M50 32 L50 80" />
            {s === "blazer" && <><circle cx="46" cy="52" r="1.2" fill={ink} /><circle cx="46" cy="62" r="1.2" fill={ink} /><path d="M32 62 L41 62 M59 62 L68 62" /></>}
            {s === "jacket" && i.pattern === "leather" && <path d="M58 16 L40 56" strokeDasharray="2 1.2" />}
            {s === "jacket" && i.pattern === "denim" && <path d="M30 46 L42 46 M58 46 L70 46" strokeDasharray="1.5 1" />}
          </g>
        ),
      };
    case "vest":
      return { d: VEST };
    case "sneakers":
      return {
        d: "M10 58 Q12 40 30 40 L44 38 Q54 48 70 50 Q88 52 90 62 L90 70 L10 70 Z",
        extra: (ink, acc) => (
          <g>
            <path d="M10 66 L90 66 L90 72 Q50 76 10 72 Z" fill="#f4f4f2" stroke={ink} strokeWidth="1" />
            <path d="M34 42 L40 54 M40 41 L46 52 M46 42 L52 50" stroke={ink} strokeWidth="1.2" />
            <path d="M56 56 Q64 52 74 58" stroke={acc} strokeWidth="3" fill="none" />
          </g>
        ),
      };
    case "boots":
      return {
        d: "M24 12 L50 12 L52 52 Q70 54 84 62 Q90 66 88 74 L22 74 Q20 50 24 12 Z",
        extra: (ink) => (
          <g>
            <path d="M22 70 L88 70 L88 78 L22 78 Z" fill={shade("#333333", -0.3)} />
            <path d="M48 16 L48 46 Q46 52 52 52" stroke={ink} strokeWidth="1.2" fill="none" opacity="0.7" />
          </g>
        ),
      };
    case "loafers":
      return {
        d: "M12 60 Q14 46 32 46 Q52 44 66 50 Q86 54 88 64 L88 70 L12 70 Z",
        extra: (ink) => (
          <g>
            <path d="M36 50 Q50 56 64 52" stroke={ink} strokeWidth="1.4" fill="none" />
            <rect x="44" y="51" width="10" height="3" rx="1" fill="none" stroke={ink} strokeWidth="1" />
            <path d="M12 68 L88 68 L88 72 L12 72 Z" fill={shade("#2a1a12", 0)} />
          </g>
        ),
      };
    case "heels":
      return {
        d: "M16 40 Q24 34 30 40 Q44 60 64 62 Q84 64 86 72 L68 72 Q50 70 34 58 L26 78 L22 78 L22 50 Q18 46 16 40 Z",
        extra: (ink) => <path d="M30 40 Q36 44 44 40" stroke={ink} strokeWidth="1.6" fill="none" />,
      };
    case "sandals":
      return {
        d: "M12 66 Q14 60 30 60 L84 62 Q90 64 88 70 L12 70 Z",
        extra: (_ink, acc) => (
          <g stroke={acc} strokeWidth="4" fill="none" strokeLinecap="round">
            <path d="M30 60 Q40 44 52 60" />
            <path d="M58 61 Q66 48 76 62" />
          </g>
        ),
      };
    case "bag":
      return {
        d: "M18 38 L82 38 L86 88 L14 88 Z",
        extra: (ink) => (
          <g fill="none" stroke={ink} strokeWidth="2.2">
            <path d="M34 38 Q34 12 50 12 Q66 12 66 38" />
            <path d="M18 46 L82 46" strokeWidth="1" opacity="0.5" />
          </g>
        ),
      };
    case "hat":
      return {
        d: "M22 62 Q20 30 50 28 Q80 30 78 62 Z",
        extra: (ink) => (
          <g>
            <path d="M22 62 Q50 58 92 70 Q60 76 22 66 Z" fill={ink} opacity="0.35" />
            <circle cx="50" cy="28" r="2.4" fill={ink} />
            <path d="M50 30 L50 60 M36 32 Q40 46 38 62 M64 32 Q60 46 62 62" stroke={ink} strokeWidth="0.9" fill="none" opacity="0.6" />
          </g>
        ),
      };
    case "belt":
      return {
        d: "M6 44 L94 44 L94 56 L6 56 Z",
        extra: (ink) => (
          <g fill="none" stroke="#c9a13b" strokeWidth="2.4">
            <rect x="20" y="40" width="14" height="20" rx="2" />
            <path d="M27 50 L40 50" />
            {[52, 62, 72].map((x) => <circle key={x} cx={x} cy="50" r="1.2" fill={ink} stroke="none" />)}
          </g>
        ),
      };
    case "scarf":
      return {
        d: "M30 8 L52 8 L54 70 L62 92 L46 92 L40 72 L36 92 L22 92 L30 68 Z",
        extra: (ink) => (
          <g stroke={ink} strokeWidth="1" opacity="0.7">
            {[24, 28, 32, 36].map((x) => <path key={x} d={`M${x} 92 L${x - 1} 97`} />)}
            {[48, 52, 56, 60].map((x) => <path key={x} d={`M${x} 92 L${x + 1} 97`} />)}
          </g>
        ),
      };
    case "sunglasses":
      return {
        d: "M8 42 L44 42 Q46 64 28 66 Q10 66 8 42 Z M56 42 L92 42 Q90 66 72 66 Q54 64 56 42 Z",
        extra: (ink) => <path d="M44 46 Q50 40 56 46" stroke={ink} strokeWidth="2.4" fill="none" />,
      };
    default:
      return { d: "M30 20 L70 20 L74 84 L26 84 Z" };
  }
}

function patternDef(id: string, i: GarmentItem, base: string): JSX.Element | null {
  const acc = i.color.accents[0]?.hex ?? shade(base, hslOf(base)[2] > 0.5 ? -0.4 : 0.5);
  const acc2 = i.color.accents[1]?.hex ?? shade(base, -0.3);
  switch (i.pattern) {
    case "striped":
      return <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill={base} /><rect width="6" height="2.2" fill={acc} /></pattern>;
    case "plaid":
      return (
        <pattern id={id} width="16" height="16" patternUnits="userSpaceOnUse">
          <rect width="16" height="16" fill={base} />
          <rect width="16" height="4" y="6" fill={acc} opacity="0.55" />
          <rect width="4" height="16" x="6" fill={acc} opacity="0.55" />
          <rect width="16" height="1" y="13" fill={acc2} opacity="0.7" />
          <rect width="1" height="16" x="13" fill={acc2} opacity="0.7" />
        </pattern>
      );
    case "houndstooth":
      return (
        <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="6" height="6" fill={i.color.accents[1]?.hex ?? "#dcdcd8"} />
          <path d="M0 0 L3 0 L3 3 L6 3 L3 6 L3 3 L0 3 Z" fill={acc} />
        </pattern>
      );
    case "polka-dot":
      return <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill={base} /><circle cx="4" cy="4" r="1.6" fill={acc} /></pattern>;
    case "floral":
      return (
        <pattern id={id} width="14" height="14" patternUnits="userSpaceOnUse">
          <rect width="14" height="14" fill={base} />
          {[[4, 4], [11, 10]].map(([x, y], k) => (
            <g key={k} fill={k ? acc2 : acc}>
              {[0, 72, 144, 216, 288].map((r) => <ellipse key={r} cx={x} cy={y - 1.6} rx="1" ry="1.7" transform={`rotate(${r} ${x} ${y})`} />)}
              <circle cx={x} cy={y} r="0.8" fill="#f2d478" />
            </g>
          ))}
        </pattern>
      );
    case "animal":
      return (
        <pattern id={id} width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="12" height="12" fill={base} />
          <path d="M2 2 q2 -1 3 1 q-1 2 -3 1Z M8 7 q2 -1 3 1 q-1 2 -3 1Z M3 9 q1 -1 2 0 q0 2 -2 1Z" fill={acc} />
        </pattern>
      );
    case "camo":
      return (
        <pattern id={id} width="20" height="20" patternUnits="userSpaceOnUse">
          <rect width="20" height="20" fill={base} />
          <path d="M2 3 q5 -3 8 1 q-2 5 -8 3Z M12 12 q5 -2 7 2 q-3 4 -7 1Z" fill={acc} />
          <path d="M11 3 q3 0 4 3 q-3 2 -5 0Z M2 13 q3 -1 5 2 q-3 3 -5 0Z" fill={acc2} />
        </pattern>
      );
    case "knit":
    case "corduroy":
      return <pattern id={id} width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill={base} /><rect width="1" height="3" fill={shade(base, -0.12)} /></pattern>;
    case "denim":
      return (
        <pattern id={id} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="4" height="4" fill={base} /><rect width="1" height="4" fill={shade(base, 0.12)} opacity="0.7" />
        </pattern>
      );
    case "linen":
      return (
        <pattern id={id} width="4" height="4" patternUnits="userSpaceOnUse">
          <rect width="4" height="4" fill={base} /><rect width="4" height="0.6" fill={shade(base, -0.08)} /><rect width="0.6" height="4" fill={shade(base, 0.08)} />
        </pattern>
      );
    case "graphic":
      return null;
    default:
      return null;
  }
}

export function GarmentArt({ item, className }: { item: GarmentItem; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const base = item.color.dominant.hex;
  const [, , l] = hslOf(base);
  const ink = l > 0.55 ? shade(base, -0.45) : shade(base, 0.35);
  const acc = item.color.accents[0]?.hex ?? (l > 0.5 ? "#1c2540" : "#e8572a");
  const { d, extra } = shapeFor(item);
  const pid = `p${uid}`;
  const pat = patternDef(pid, item, base);
  const gid = `g${uid}`;
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label={item.name}>
      <defs>
        {pat}
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={item.pattern === "leather" ? 0.28 : 0.12} />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.16" />
        </linearGradient>
      </defs>
      <g style={{ filter: "drop-shadow(0 2px 2.5px rgba(0,0,0,.22))" }}>
        <path d={d} fill={pat ? `url(#${pid})` : base} stroke={shade(base, l > 0.5 ? -0.25 : -0.4)} strokeWidth="1" strokeLinejoin="round" fillRule="evenodd" />
        <path d={d} fill={`url(#${gid})`} fillRule="evenodd" />
        {item.pattern === "graphic" && (
          <g>
            <circle cx="50" cy="50" r="11" fill={acc} />
            <path d="M43 52 L50 40 L57 52 Z" fill={item.color.accents[1]?.hex ?? "#f4f4f2"} />
          </g>
        )}
        {extra?.(ink, acc)}
      </g>
    </svg>
  );
}
