import {
  BanknoteIcon,
  Building2Icon,
  CircleDollarSignIcon,
  IndianRupeeIcon,
  LandmarkIcon,
  MonitorIcon,
  ShieldCheckIcon,
  SmartphoneIcon,
  StoreIcon,
  WalletIcon,
  WrenchIcon,
} from "lucide-react";

/**
 * Hand-built SVG artwork for the marketing site.
 *
 * All artwork is inline SVG so it stays crisp at any size, needs no external
 * image host, and can be themed with the brand tokens instead of hard-coded
 * colours.
 */

export const SERVICE_GLYPHS: {
  match: string;
  icon: React.ComponentType<{ className?: string }>;
  from: string;
  to: string;
}[] = [
  { match: "bank", icon: LandmarkIcon, from: "var(--brand-blue)", to: "var(--brand-navy)" },
  { match: "csc", icon: StoreIcon, from: "var(--brand-orange)", to: "var(--brand-blue)" },
  { match: "centre", icon: StoreIcon, from: "var(--brand-orange)", to: "var(--brand-blue)" },
  { match: "store", icon: StoreIcon, from: "var(--brand-orange)", to: "var(--brand-blue)" },
  { match: "gov", icon: Building2Icon, from: "var(--brand-navy)", to: "var(--brand-blue)" },
  { match: "cyber", icon: MonitorIcon, from: "var(--brand-blue)", to: "var(--brand-navy)" },
  { match: "loan", icon: IndianRupeeIcon, from: "var(--brand-orange)", to: "var(--brand-navy)" },
  { match: "credit", icon: CircleDollarSignIcon, from: "var(--brand-blue)", to: "var(--brand-navy)" },
  { match: "insur", icon: ShieldCheckIcon, from: "var(--brand-navy)", to: "var(--brand-blue)" },
  { match: "cash", icon: WalletIcon, from: "var(--brand-orange)", to: "var(--brand-blue)" },
  { match: "banknote", icon: BanknoteIcon, from: "var(--brand-orange)", to: "var(--brand-navy)" },
  { match: "mobile", icon: SmartphoneIcon, from: "var(--brand-blue)", to: "var(--brand-navy)" },
  { match: "money", icon: WalletIcon, from: "var(--brand-orange)", to: "var(--brand-blue)" },
];

/**
 * Picks an icon + gradient for a service or category name.
 */
export function glyphFor(name?: string | null) {
  const key = (name ?? "").toLowerCase();
  const match = SERVICE_GLYPHS.find((entry) => key.includes(entry.match));
  if (match) {
    return match;
  }
  const fallback = SERVICE_GLYPHS[SERVICE_GLYPHS.length - 1];
  return { ...fallback, icon: WrenchIcon };
}

/**
 * A gradient-filled rounded tile holding a lucide icon.
 */
export function GlyphTile({
  name,
  className = "size-12",
  iconClassName = "size-6",
}: {
  name?: string | null;
  className?: string;
  iconClassName?: string;
}) {
  const glyph = glyphFor(name);
  const Icon = glyph.icon;

  return (
    <span
      className={`inline-flex items-center justify-center rounded-xl text-white shadow-sm ${className}`}
      style={{
        backgroundImage: `linear-gradient(135deg, ${glyph.from}, ${glyph.to})`,
      }}
    >
      <Icon className={iconClassName} aria-hidden="true" />
    </span>
  );
}

/**
 * Hero artwork: a stylised partner dashboard with a wallet, a live status
 * timeline and a commission trend chart.
 */
export function HeroArtwork({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 560 460"
      className={className}
      role="img"
      aria-label="Illustration of the SetuServe partner dashboard showing wallet balance, application status and commission earnings"
    >
      <defs>
        <linearGradient id="ss-card" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--brand-navy)" />
          <stop offset="100%" stopColor="var(--brand-blue)" />
        </linearGradient>
        <linearGradient id="ss-bar" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--brand-blue)" />
          <stop offset="100%" stopColor="var(--brand-orange)" />
        </linearGradient>
        <linearGradient id="ss-glow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--brand-orange)" stopOpacity="0.55" />
          <stop offset="100%" stopColor="var(--brand-blue)" stopOpacity="0.15" />
        </linearGradient>
        <filter id="ss-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="18" stdDeviation="18" floodColor="#0b1533" floodOpacity="0.22" />
        </filter>
      </defs>

      <circle cx="470" cy="90" r="120" fill="url(#ss-glow)" opacity="0.5" />
      <circle cx="70" cy="390" r="110" fill="url(#ss-glow)" opacity="0.35" />

      {/* Dashboard shell */}
      <g filter="url(#ss-shadow)">
        <rect x="20" y="30" width="380" height="300" rx="22" fill="#ffffff" />
        <rect x="20" y="30" width="380" height="46" rx="22" fill="url(#ss-card)" />
        <rect x="20" y="60" width="380" height="16" fill="url(#ss-card)" />
        <circle cx="44" cy="53" r="6" fill="var(--brand-orange)" />
        <circle cx="64" cy="53" r="6" fill="#ffffff" opacity="0.7" />
        <circle cx="84" cy="53" r="6" fill="#ffffff" opacity="0.45" />
        <rect x="250" y="45" width="130" height="16" rx="8" fill="#ffffff" opacity="0.22" />

        {/* Wallet balance tile */}
        <rect x="44" y="98" width="160" height="92" rx="16" fill="var(--brand-surface)" />
        <rect x="60" y="116" width="62" height="10" rx="5" fill="var(--brand-navy)" opacity="0.35" />
        <rect x="60" y="138" width="104" height="20" rx="8" fill="var(--brand-navy)" opacity="0.85" />
        <rect x="60" y="166" width="48" height="8" rx="4" fill="var(--brand-orange)" />

        {/* Status list */}
        <rect x="220" y="98" width="156" height="92" rx="16" fill="#ffffff" stroke="var(--border)" />
        <rect x="236" y="114" width="70" height="8" rx="4" fill="var(--brand-navy)" opacity="0.4" />
        <circle cx="240" cy="140" r="6" fill="var(--brand-blue)" />
        <rect x="252" y="136" width="96" height="8" rx="4" fill="var(--brand-navy)" opacity="0.22" />
        <circle cx="240" cy="162" r="6" fill="var(--brand-orange)" />
        <rect x="252" y="158" width="74" height="8" rx="4" fill="var(--brand-navy)" opacity="0.22" />

        {/* Commission chart */}
        <rect x="44" y="206" width="332" height="104" rx="16" fill="#ffffff" stroke="var(--border)" />
        <rect x="60" y="222" width="86" height="9" rx="4.5" fill="var(--brand-navy)" opacity="0.4" />
        <g>
          <rect x="60" y="270" width="18" height="24" rx="6" fill="var(--brand-blue)" opacity="0.35" />
          <rect x="88" y="256" width="18" height="38" rx="6" fill="var(--brand-blue)" opacity="0.5" />
          <rect x="116" y="244" width="18" height="50" rx="6" fill="var(--brand-blue)" opacity="0.65" />
          <rect x="144" y="262" width="18" height="32" rx="6" fill="var(--brand-blue)" opacity="0.45" />
          <rect x="172" y="236" width="18" height="58" rx="6" fill="var(--brand-orange)" opacity="0.8" />
          <rect x="200" y="250" width="18" height="44" rx="6" fill="var(--brand-blue)" opacity="0.6" />
          <rect x="228" y="228" width="18" height="66" rx="6" fill="var(--brand-orange)" />
          <rect x="256" y="248" width="18" height="46" rx="6" fill="var(--brand-blue)" opacity="0.55" />
          <rect x="284" y="222" width="18" height="72" rx="6" fill="url(#ss-bar)" />
          <rect x="312" y="240" width="18" height="54" rx="6" fill="var(--brand-blue)" opacity="0.5" />
        </g>
      </g>

      {/* Floating commission badge */}
      <g filter="url(#ss-shadow)">
        <rect x="330" y="24" width="204" height="86" rx="18" fill="#ffffff" />
        <rect x="348" y="44" width="44" height="44" rx="14" fill="url(#ss-bar)" />
        <path
          d="M370 56v20M362 62h16M364 70h12"
          stroke="#ffffff"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
        <rect x="406" y="50" width="94" height="9" rx="4.5" fill="var(--brand-navy)" opacity="0.35" />
        <rect x="406" y="68" width="62" height="14" rx="7" fill="var(--brand-navy)" opacity="0.85" />
        <rect x="406" y="90" width="48" height="7" rx="3.5" fill="var(--brand-orange)" />
      </g>

      {/* Mobile tracking card */}
      <g filter="url(#ss-shadow)">
        <rect x="330" y="150" width="186" height="250" rx="26" fill="#ffffff" />
        <rect x="344" y="164" width="158" height="222" rx="18" fill="var(--brand-surface)" />
        <rect x="366" y="182" width="70" height="10" rx="5" fill="var(--brand-navy)" opacity="0.4" />
        <circle cx="378" cy="222" r="9" fill="var(--brand-blue)" />
        <circle cx="378" cy="258" r="9" fill="var(--brand-blue)" opacity="0.6" />
        <circle cx="378" cy="294" r="9" fill="var(--brand-orange)" opacity="0.35" />
        <path
          d="M378 231v18M378 267v18"
          stroke="var(--brand-blue)"
          strokeWidth="2"
          strokeDasharray="4 5"
          opacity="0.5"
        />
        <rect x="396" y="216" width="86" height="9" rx="4.5" fill="var(--brand-navy)" opacity="0.5" />
        <rect x="396" y="252" width="70" height="9" rx="4.5" fill="var(--brand-navy)" opacity="0.35" />
        <rect x="396" y="288" width="80" height="9" rx="4.5" fill="var(--brand-navy)" opacity="0.25" />
        <rect x="360" y="322" width="126" height="34" rx="12" fill="var(--brand-navy)" opacity="0.9" />
        <rect x="378" y="336" width="70" height="8" rx="4" fill="#ffffff" opacity="0.9" />
      </g>

      {/* Floating service points */}
      <g filter="url(#ss-shadow)">
        <rect x="14" y="330" width="176" height="78" rx="18" fill="#ffffff" />
        <circle cx="48" cy="369" r="18" fill="url(#ss-bar)" />
        <path d="M40 369h16M48 361v16" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
        <rect x="76" y="352" width="88" height="9" rx="4.5" fill="var(--brand-navy)" opacity="0.4" />
        <rect x="76" y="370" width="58" height="9" rx="4.5" fill="var(--brand-navy)" opacity="0.75" />
        <rect x="76" y="388" width="70" height="7" rx="3.5" fill="var(--brand-orange)" />
      </g>
    </svg>
  );
}

/**
 * Abstract map of the partner network — a dot matrix that reads as the Indian
 * subcontinent with glowing service points across it.
 */
export function NetworkArtwork({ className = "" }: { className?: string }) {
  const dots: { x: number; y: number; r: number; hot?: boolean }[] = [];
  const rows = [
    { y: 34, count: 3, x0: 118, step: 13 },
    { y: 47, count: 6, x0: 92, step: 13 },
    { y: 60, count: 9, x0: 66, step: 13 },
    { y: 73, count: 12, x0: 53, step: 13 },
    { y: 86, count: 13, x0: 46, step: 13 },
    { y: 99, count: 14, x0: 40, step: 13 },
    { y: 112, count: 14, x0: 40, step: 13 },
    { y: 125, count: 13, x0: 46, step: 13 },
    { y: 138, count: 11, x0: 59, step: 13 },
    { y: 151, count: 9, x0: 79, step: 13 },
    { y: 164, count: 7, x0: 105, step: 13 },
    { y: 177, count: 4, x0: 144, step: 13 },
  ];

  rows.forEach((row) => {
    for (let i = 0; i < row.count; i += 1) {
      dots.push({ x: row.x0 + i * row.step, y: row.y, r: 3.4 });
    }
  });

  const hotPoints = [
    { x: 79, y: 99 },
    { x: 144, y: 86 },
    { x: 105, y: 125 },
    { x: 158, y: 112 },
    { x: 92, y: 151 },
  ];

  return (
    <svg
      viewBox="0 0 240 210"
      className={className}
      role="img"
      aria-label="Stylised map of India with active SetuServe partner points"
    >
      <defs>
        <radialGradient id="ss-node" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--brand-orange)" />
          <stop offset="100%" stopColor="var(--brand-orange)" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g fill="var(--brand-blue)" opacity="0.42">
        {dots.map((dot, index) => (
          <circle key={index} cx={dot.x} cy={dot.y} r={dot.r} />
        ))}
      </g>

      {hotPoints.map((point, index) => (
        <g key={index}>
          <circle cx={point.x} cy={point.y} r="15" fill="url(#ss-node)" opacity="0.85" />
          <circle cx={point.x} cy={point.y} r="5" fill="var(--brand-orange)" />
        </g>
      ))}

      <g stroke="var(--brand-orange)" strokeWidth="1.4" strokeDasharray="4 6" opacity="0.6" fill="none">
        <path d="M79 99 L144 86 L158 112 L105 125 L92 151 L79 99" />
      </g>
    </svg>
  );
}

/**
 * Illustration of a partner service counter — used on the "become a partner"
 * and benefits sections.
 */
export function CounterArtwork({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 320"
      className={className}
      role="img"
      aria-label="Illustration of a partner service counter serving a customer"
    >
      <defs>
        <linearGradient id="ss-shop" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--brand-blue)" />
          <stop offset="100%" stopColor="var(--brand-navy)" />
        </linearGradient>
        <linearGradient id="ss-awning" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--brand-orange)" />
          <stop offset="100%" stopColor="#ffffff" />
        </linearGradient>
      </defs>

      <rect x="30" y="60" width="360" height="230" rx="20" fill="url(#ss-shop)" opacity="0.12" />
      <rect x="46" y="120" width="328" height="18" rx="9" fill="url(#ss-shop)" />
      <rect x="46" y="138" width="328" height="8" rx="4" fill="var(--brand-navy)" opacity="0.35" />

      {/* Counter */}
      <rect x="70" y="176" width="170" height="94" rx="12" fill="url(#ss-shop)" />
      <rect x="88" y="196" width="134" height="54" rx="8" fill="#ffffff" opacity="0.16" />
      <rect x="104" y="212" width="72" height="8" rx="4" fill="#ffffff" opacity="0.65" />
      <rect x="104" y="230" width="48" height="8" rx="4" fill="var(--brand-orange)" />

      {/* Screen on the counter */}
      <rect x="262" y="120" width="96" height="64" rx="10" fill="#ffffff" />
      <rect x="272" y="132" width="60" height="7" rx="3.5" fill="var(--brand-navy)" opacity="0.35" />
      <rect x="272" y="146" width="76" height="7" rx="3.5" fill="var(--brand-blue)" opacity="0.5" />
      <rect x="272" y="160" width="40" height="10" rx="5" fill="var(--brand-orange)" />

      {/* Partner person */}
      <circle cx="150" cy="96" r="22" fill="var(--brand-orange)" />
      <path d="M150 116c-26 0-42 16-42 36v12h84v-12c0-20-16-36-42-36z" fill="var(--brand-blue)" />
      <rect x="132" y="140" width="36" height="8" rx="4" fill="#ffffff" opacity="0.85" />

      {/* Customer person */}
      <circle cx="320" cy="86" r="19" fill="var(--brand-navy)" opacity="0.75" />
      <path d="M320 104c-23 0-37 14-37 32v10h74v-10c0-18-14-32-37-32z" fill="var(--brand-navy)" opacity="0.55" />

      {/* Handed card */}
      <rect x="196" y="120" width="34" height="22" rx="5" fill="var(--brand-orange)" />
      <rect x="196" y="120" width="34" height="7" rx="3.5" fill="var(--brand-navy)" opacity="0.35" />

      {/* Floating commission chip */}
      <rect x="26" y="14" width="132" height="46" rx="14" fill="#ffffff" />
      <circle cx="52" cy="37" r="13" fill="var(--brand-orange)" opacity="0.18" />
      <path d="M46 37h12M52 31v12" stroke="var(--brand-orange)" strokeWidth="2.6" strokeLinecap="round" />
      <rect x="74" y="28" width="66" height="7" rx="3.5" fill="var(--brand-navy)" opacity="0.4" />
      <rect x="74" y="42" width="42" height="7" rx="3.5" fill="var(--brand-navy)" opacity="0.8" />

      {/* Floating status chip */}
      <rect x="272" y="18" width="122" height="42" rx="14" fill="#ffffff" />
      <circle cx="294" cy="39" r="7" fill="var(--brand-blue)" />
      <rect x="308" y="33" width="66" height="6" rx="3" fill="var(--brand-navy)" opacity="0.35" />
      <rect x="308" y="45" width="44" height="6" rx="3" fill="var(--brand-navy)" opacity="0.7" />
    </svg>
  );
}

/**
 * Decorative circular badge with a soft glow, used behind hero headings.
 */
export function GlowOrb({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute rounded-full blur-3xl ${className}`}
      style={{
        backgroundImage:
          "radial-gradient(circle at center, color-mix(in oklch, var(--brand-orange) 55%, transparent), transparent 70%)",
      }}
    />
  );
}

/**
 * Initials avatar used for testimonials.
 */
export function AvatarArt({ name, className = "size-11" }: { name: string; className?: string }) {
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-full text-sm font-semibold text-white ${className}`}
      style={{
        backgroundImage: "linear-gradient(135deg, var(--brand-blue), var(--brand-navy))",
      }}
    >
      {initials || "SS"}
    </span>
  );
}

/**
 * Thin decorative divider with a diamond motif.
 */
export function OrnamentDivider({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 ${className}`} aria-hidden="true">
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-brand-blue/40" />
      <span className="size-1.5 rotate-45 bg-brand-orange" />
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-brand-blue/40" />
    </div>
  );
}
