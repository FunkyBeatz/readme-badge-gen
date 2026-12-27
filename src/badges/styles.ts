import type { StylePreset } from "../types.js";

/** Map CLI style presets to Shields.io `style` query values and extras. */
export function styleQuery(preset: StylePreset): string {
  switch (preset) {
    case "for-the-badge":
      return "for-the-badge";
    case "minimal":
      return "flat-square";
    case "flat":
    default:
      return "flat";
  }
}

/** Optional color override for the minimal preset (muted/clean look). */
export function styleColorParams(preset: StylePreset): string {
  if (preset === "minimal") {
    // Soft, muted defaults when Shields would otherwise pick loud colors
    return "&color=6e7781&labelColor=24292f";
  }
  return "";
}

export function isStylePreset(value: string): value is StylePreset {
  return value === "flat" || value === "for-the-badge" || value === "minimal";
}
