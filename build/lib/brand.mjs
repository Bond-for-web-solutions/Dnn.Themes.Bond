// `bond brand`: turn a few brand inputs into the :root token block for a
// client's custom/styles/custom.css - with the "-rgb" twins Bootstrap needs,
// a readable text colour on each brand colour, and a WCAG 2.2 contrast check.
//
//   bond brand --primary "#e23835" --secondary "#386bb7" --font "Inter" [--radius .75rem] [--out file]
import fs from 'node:fs';
import path from 'node:path';
import { BondError, paint } from './util.mjs';

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function parseHex(value) {
  const m = HEX.exec(String(value || '').trim());
  if (!m) throw new BondError(`"${value}" is not a hex colour like #1f5f8b.`, 'BOND030');
  let h = m[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

const hex = (rgb) => `#${rgb.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`;

/** WCAG 2.x relative luminance and contrast ratio. */
export function luminance([r, g, b]) {
  const c = [r, g, b].map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function contrast(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

const WHITE = [255, 255, 255];
const INK = [56, 62, 66]; // --bond-color-text default (antraciet)

/** Text colour for content on `bg`: white or ink, whichever contrasts more. */
export function onColor(bg) {
  return contrast(bg, WHITE) >= contrast(bg, INK) ? WHITE : INK;
}

/** Darken (amount < 0) or lighten towards black/white until `ratio` against `against` is reached. */
export function adjustForContrast(color, against, ratio) {
  let c = color;
  const dark = luminance(against) > 0.5;
  for (let i = 0; i < 40 && contrast(c, against) < ratio; i++) c = c.map((v) => (dark ? v * 0.93 : v + (255 - v) * 0.12));
  return c;
}

/**
 * @returns {{ css: string, checks: {label:string, ratio:number, pass:boolean}[] }}
 */
export function brandCss({ primary, secondary, font, headingFont, radius, background }) {
  const bg = parseHex(background || '#fbf6f1'); // default page background: papier
  const p = parseHex(primary);
  const s = secondary ? parseHex(secondary) : null;
  const checks = [];
  const lines = [];
  const add = (name, value, note) => lines.push(`  --bond-${name}: ${value};${note ? ` /* ${note} */` : ''}`);

  if (background) {
    add('color-bg', hex(bg));
    add('color-bg-rgb', bg.join(', '));
  }
  const onP = onColor(p);
  add('color-primary', hex(p));
  add('color-primary-rgb', p.join(', '));
  add('color-on-primary', hex(onP));
  // Hover lightens behind dark text and darkens behind white text.
  add('color-hover-mix', onP === WHITE ? '#000' : '#fff');
  add('color-primary-soft', hex(p.map((v) => v + (255 - v) * 0.65)), 'soft fields, small blocks');
  checks.push({ label: 'Text on primary (buttons)', ratio: contrast(onP, p), min: 4.5 });
  if (contrast(onP, p) < 4.5) {
    // Keep the brand colour for large surfaces; buttons/links get a shade that passes.
    const shade = adjustForContrast(p, onP, 4.5);
    add('color-primary-hover', hex(adjustForContrast(shade, onP, 5.5)), 'hover: darker than the button colour');
    lines.push(`  /* Buttons fail with ${hex(p)}: consider --bond-color-primary: ${hex(shade)} (and -rgb ${shade.map(Math.round).join(', ')}) for 4.5:1 */`);
  }
  // Text, links, labels, focus and thin borders use the "strong" shade: the
  // brand colour itself when it reads as text, else a darker shade (4.5:1).
  const strong = contrast(p, bg) < 4.5 ? adjustForContrast(p, bg, 4.5) : p;
  add('color-primary-strong', hex(strong), strong === p ? '' : 'primary is too light for text; darkened to 4.5:1');
  add('color-primary-strong-rgb', strong.map(Math.round).join(', '));
  checks.push({ label: 'Links and labels on background', ratio: contrast(strong, bg), min: 4.5 });
  if (s) {
    const onS = onColor(s);
    add('color-secondary', hex(s));
    add('color-secondary-rgb', s.join(', '));
    add('color-on-secondary', hex(onS));
    add('color-secondary-hover-mix', onS === WHITE ? '#000' : '#fff');
    checks.push({ label: 'Text on secondary', ratio: contrast(onS, s), min: 4.5 });
  }
  if (font) {
    const stack = `"${font.replace(/"/g, '')}", system-ui, -apple-system, "Segoe UI", roboto, arial, sans-serif`;
    add('font-body', stack);
    add('font-heading', headingFont ? `"${headingFont.replace(/"/g, '')}", ${stack}` : 'var(--bond-font-body)');
    add('font-weight-body', '400', 'Museo Sans light (300) is Bond-specific');
  }
  if (radius) {
    if (!/^\d*\.?\d+(rem|px|em)$/.test(radius)) throw new BondError(`--radius must be a length like .5rem or 8px (got "${radius}").`, 'BOND030');
    add('radius-md', radius);
    add('radius-card', radius);
    add('radius-button', 'var(--bond-radius-md)');
  }
  for (const c of checks) c.pass = c.ratio >= c.min;
  const css = `/* Brand tokens - generated by \`pnpm brand\` (Bond Theme). WCAG 2.2 contrast:
${checks.map((c) => ` *   ${c.pass ? 'pass' : 'FAIL'} ${c.ratio.toFixed(2)}:1 ${c.label} (needs ${c.min}:1)`).join('\n')}
 */
:root {
${lines.join('\n')}
}
`;
  return { css, checks };
}

export function brand(opts) {
  if (!opts.primary) throw new BondError('Usage: bond brand --primary "#e23835" [--secondary "#386bb7"] [--font "Inter"] [--heading-font "..."] [--radius .75rem] [--background "#ffffff"] [--out custom/styles/brand.css]', 'BOND030');
  const { css, checks } = brandCss(opts);
  for (const c of checks) console.log(`  ${c.pass ? paint.green('pass') : paint.red('FAIL')} ${c.ratio.toFixed(2)}:1  ${c.label} (WCAG AA needs ${c.min}:1)`);
  if (opts.out) {
    const file = path.resolve(opts.out);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, css);
    console.log(`bond: wrote ${file} - paste it at the top of custom/styles/custom.css on the site.`);
  } else {
    console.log(`\n${css}`);
  }
  return checks.every((c) => c.pass);
}
