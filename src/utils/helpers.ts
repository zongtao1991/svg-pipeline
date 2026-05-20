import path from 'node:path';

/**
 * Convert filename to PascalCase component name.
 * "arrow-left.svg" → "ArrowLeft"
 * "icon_home_filled.svg" → "IconHomeFilled"
 */
export function toPascalCase(filename: string): string {
  const base = path.basename(filename, path.extname(filename));
  return base
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join('');
}

/** Check if a string looks like a color value */
export function isColorValue(val: string): boolean {
  const v = val.trim().toLowerCase();
  return (
    /^#[0-9a-f]{3,8}$/i.test(v) ||
    /^rgb[a]?\(/.test(v) ||
    /^hsl[a]?\(/.test(v) ||
    NAMED_COLORS.has(v)
  );
}

/** Common SVG named colors (subset) */
const NAMED_COLORS = new Set([
  'black', 'white', 'red', 'green', 'blue', 'yellow', 'orange', 'purple',
  'pink', 'gray', 'grey', 'cyan', 'magenta', 'lime', 'navy', 'teal',
  'maroon', 'olive', 'silver', 'aqua', 'fuchsia',
]);

/** Attributes that are Figma/editor artifacts */
export const DEAD_ATTRS = new Set([
  'data-name', 'sketch:type', 'xmlns:sketch', 'xmlns:xlink',
  'xmlns:serif', 'serif:id', 'inkscape:label', 'inkscape:groupmode',
  'sodipodi:nodetypes', 'style', // inline style gets special handling
]);

/** Elements that are dead code in production icons */
export const DEAD_ELEMENTS = new Set([
  'metadata', 'title', 'desc', 'sodipodi:namedview', 'inkscape:perspective',
]);
