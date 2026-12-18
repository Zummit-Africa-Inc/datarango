/**
 * Org branding: turns an org's primary and secondary colors into full
 * 50–950 shade scales and the CSS that swaps them in for the app's own.
 *
 * Shades are built in OKLCH so every step keeps the brand's hue and steps
 * look evenly spaced. The org's exact color sits at the step whose lightness
 * is closest to it; the other steps follow a fixed lightness curve with
 * chroma tapering towards the very light and very dark ends, then are pulled
 * back into sRGB if they fall outside it.
 */

export const SHADE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
export type ShadeStep = (typeof SHADE_STEPS)[number];
export type ShadeScale = Record<ShadeStep, string>;

const LIGHTNESS = [0.975, 0.94, 0.885, 0.81, 0.71, 0.63, 0.55, 0.47, 0.4, 0.34, 0.25];
const CHROMA = [0.12, 0.25, 0.45, 0.7, 0.9, 1, 1, 0.92, 0.8, 0.68, 0.5];

const HEX = /^#?([0-9a-f]{6})$/i;

export const isHexColor = (value: string | null | undefined): value is string =>
  !!value && HEX.test(value.trim());

type Rgb = [number, number, number];
type Oklch = [number, number, number];

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

const hexToRgb = (hex: string): Rgb => {
  const n = parseInt(HEX.exec(hex.trim())![1]!, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

const rgbToHex = ([r, g, b]: Rgb) =>
  `#${[r, g, b]
    .map((c) =>
      Math.round(Math.min(1, Math.max(0, c)) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

const rgbToOklch = ([r, g, b]: Rgb): Oklch => {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(a, bb), (Math.atan2(bb, a) * 180) / Math.PI];
};

/** OKLCH → linear-free sRGB, unclamped (so callers can tell if it's in gamut). */
const oklchToRgb = ([L, C, H]: Oklch): Rgb => {
  const h = (H * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
};

const inGamut = (rgb: Rgb) => rgb.every((c) => c >= -0.0005 && c <= 1.0005);

/** Lowers chroma until the color fits sRGB, keeping lightness and hue. */
const toGamutHex = ([L, C, H]: Oklch) => {
  let lo = 0;
  let hi = C;
  if (inGamut(oklchToRgb([L, C, H]))) return rgbToHex(oklchToRgb([L, C, H]));
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut(oklchToRgb([L, mid, H]))) lo = mid;
    else hi = mid;
  }
  return rgbToHex(oklchToRgb([L, lo, H]));
};

/** Index (0–10) of the step the color itself belongs at. */
export const baseStepIndex = (hex: string) => {
  const [L] = rgbToOklch(hexToRgb(hex));
  let best = 0;
  LIGHTNESS.forEach((target, i) => {
    if (Math.abs(target - L) < Math.abs(LIGHTNESS[best]! - L)) best = i;
  });
  return best;
};

/** The 50–950 scale for a color, with the color itself at its own step. */
export const shadeScale = (hex: string): ShadeScale => {
  const base = hex.trim().toLowerCase().replace(/^#?/, "#");
  const [, C, H] = rgbToOklch(hexToRgb(base));
  const at = baseStepIndex(base);
  const peak = C / CHROMA[at]!;

  return Object.fromEntries(
    SHADE_STEPS.map((step, i) => [
      step,
      i === at ? base : toGamutHex([LIGHTNESS[i]!, peak * CHROMA[i]!, H]),
    ]),
  ) as ShadeScale;
};

const luminance = (hex: string) => {
  const [r, g, b] = hexToRgb(hex).map(toLinear) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
};

/** White or near-black, whichever reads better on the color. */
export const readableOn = (hex: string) =>
  contrast(hex, "#ffffff") >= contrast(hex, "#0c0a09") ? "#ffffff" : "#0c0a09";

const step = (scale: ShadeScale, index: number) =>
  scale[SHADE_STEPS[Math.min(10, Math.max(0, index))]!];

const declarations = (vars: Record<string, string>) =>
  Object.entries(vars)
    .map(([name, value]) => `${name}:${value};`)
    .join("");

const scaleVars = (prefix: string, scale: ShadeScale, reverse = false) =>
  Object.fromEntries(
    SHADE_STEPS.map((s, i) => [`--${prefix}-${s}`, scale[SHADE_STEPS[reverse ? 10 - i : i]!]]),
  );

export interface OrgBrand {
  primaryColor?: string | null;
  secondaryColor?: string | null;
}

/**
 * The CSS that replaces the app's colors with the org's. Empty when neither
 * color is set. The selectors (`html:root`, `html.dark`) outrank the token
 * sheet's `:root` and `.dark`, so the order the two load in doesn't matter.
 */
export const brandThemeCss = ({ primaryColor, secondaryColor }: OrgBrand) => {
  const light: Record<string, string> = {};
  const dark: Record<string, string> = {};

  if (isHexColor(primaryColor)) {
    const scale = shadeScale(primaryColor);
    const at = baseStepIndex(primaryColor);
    const lightPrimary = step(scale, at);
    // In dark mode the brand shouldn't sink into the background.
    const darkAt = Math.min(at, 5);
    const darkPrimary = step(scale, darkAt);

    Object.assign(light, scaleVars("legacy-primary", scale), scaleVars("brand-primary", scale), {
      "--primary": lightPrimary,
      "--primary-hover": step(scale, at - 1),
      "--primary-pressed": step(scale, at + 2),
      "--primary-foreground": readableOn(lightPrimary),
      "--primary-soft": scale[50],
      "--primary-soft-foreground": scale[800],
      // Kept mid-scale so focus stays visible even for a very light brand.
      "--ring": step(scale, Math.min(Math.max(at, 4), 6)),
    });
    Object.assign(
      dark,
      scaleVars("legacy-primary", scale, true),
      scaleVars("brand-primary", scale),
      {
        "--primary": darkPrimary,
        "--primary-hover": step(scale, darkAt - 1),
        "--primary-pressed": step(scale, darkAt + 1),
        "--primary-foreground": readableOn(darkPrimary),
        "--primary-soft": scale[950],
        "--primary-soft-foreground": scale[300],
        "--ring": step(scale, darkAt - 1),
      },
    );
  }

  if (isHexColor(secondaryColor)) {
    const scale = shadeScale(secondaryColor);
    const at = baseStepIndex(secondaryColor);
    const darkAt = Math.min(at, 5);
    Object.assign(light, scaleVars("brand-secondary", scale), {
      "--brand-secondary": step(scale, at),
      "--brand-secondary-foreground": readableOn(step(scale, at)),
      "--brand-secondary-soft": scale[50],
      "--brand-secondary-soft-foreground": scale[800],
      "--chart-2": step(scale, at),
    });
    Object.assign(dark, scaleVars("brand-secondary", scale), {
      "--brand-secondary": step(scale, darkAt),
      "--brand-secondary-foreground": readableOn(step(scale, darkAt)),
      "--brand-secondary-soft": scale[950],
      "--brand-secondary-soft-foreground": scale[300],
      "--chart-2": step(scale, darkAt),
    });
  }

  if (Object.keys(light).length === 0) return "";
  return `html:root,html .light{${declarations(light)}}html.dark,html .dark{${declarations(dark)}}`;
};

/* ----------------------------- caching + boot ----------------------------- */

/** localStorage key for the last applied brand. Read before first paint. */
export const BRAND_STORAGE_KEY = "dr-brand";
export const BRAND_STYLE_ID = "dr-brand";

interface StoredBrand {
  orgId: string;
  primaryColor: string | null;
  secondaryColor: string | null;
  css: string;
}

/**
 * Applies an org's brand now and remembers it, so the next page load can
 * apply it before anything paints. Passing no colors clears it.
 */
export const applyBrandTheme = (orgId: string | null, brand: OrgBrand) => {
  if (typeof document === "undefined") return;
  const css = orgId ? brandThemeCss(brand) : "";

  let style = document.getElementById(BRAND_STYLE_ID) as HTMLStyleElement | null;
  if (css) {
    if (!style) {
      style = document.createElement("style");
      style.id = BRAND_STYLE_ID;
      document.head.appendChild(style);
    }
    if (style.textContent !== css) style.textContent = css;
  } else {
    style?.remove();
  }

  try {
    if (css && orgId) {
      const stored: StoredBrand = {
        orgId,
        primaryColor: brand.primaryColor ?? null,
        secondaryColor: brand.secondaryColor ?? null,
        css,
      };
      localStorage.setItem(BRAND_STORAGE_KEY, JSON.stringify(stored));
    } else {
      localStorage.removeItem(BRAND_STORAGE_KEY);
    }
  } catch {
    // Storage can be unavailable (private mode, quota); the page is still themed.
  }
};

/** Removes the brand and forgets it, e.g. on sign-out. */
export const clearBrandTheme = () => applyBrandTheme(null, {});

/**
 * A tiny script for the document `<head>`: applies the remembered brand
 * before first paint, so a returning user never sees the default colors
 * flash first. It only copies stored CSS into a style tag; no color math.
 */
export const BRAND_BOOT_SCRIPT = `(function(){try{var s=localStorage.getItem(${JSON.stringify(
  BRAND_STORAGE_KEY,
)});if(!s)return;var b=JSON.parse(s);if(!b||typeof b.css!=="string"||!b.css)return;var e=document.createElement("style");e.id=${JSON.stringify(
  BRAND_STYLE_ID,
)};e.textContent=b.css;document.head.appendChild(e);}catch(_){}})();`;
