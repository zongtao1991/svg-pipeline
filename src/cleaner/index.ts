import * as cheerio from 'cheerio';
import type { PipelineOptions } from '../types.js';
import { DEAD_ATTRS, DEAD_ELEMENTS, isColorValue } from '../utils/helpers.js';

/**
 * Core SVG cleaner — takes raw SVG string, returns cleaned SVG string.
 */
export function cleanSvg(raw: string, opts: PipelineOptions): { svg: string; warnings: string[] } {
  const warnings: string[] = [];
  const $ = cheerio.load(raw, { xml: true });

  // 1. Remove dead elements (walk all nodes to handle namespaced tags)
  $('*').each(function () {
    const el = this as any;
    const tagName = (el.tagName || el.name || '').toLowerCase();
    if (DEAD_ELEMENTS.has(tagName)) {
      $(this).remove();
    }
  });

  // 2. Remove XML comments
  $('*').contents().filter(function () {
    return this.type === 'comment';
  }).remove();

  // 3. Remove dead attributes from all elements
  $('*').each(function () {
    const el = $(this);
    const attribs = (this as any).attribs || {};
    for (const attr of Object.keys(attribs)) {
      if (DEAD_ATTRS.has(attr)) {
        // Preserve style if it contains url() refs (gradients, clips)
        if (attr === 'style' && attribs[attr].includes('url(')) {
          continue;
        }
        el.removeAttr(attr);
      }
    }
  });

  // 4. Collect IDs referenced by url()
  const referencedIds = new Set<string>();
  const urlRefPattern = /url\(#([^)]+)\)/g;
  const fullSvg = $.xml();
  let match: RegExpExecArray | null;
  while ((match = urlRefPattern.exec(fullSvg)) !== null) {
    referencedIds.add(match[1]);
  }

  // 5. Remove unreferenced IDs (Figma layer IDs)
  $('[id]').each(function () {
    const id = $(this).attr('id');
    if (id && !referencedIds.has(id)) {
      $(this).removeAttr('id');
    }
  });

  // 6. Remove empty <defs>
  $('defs').each(function () {
    if ($(this).children().length === 0) {
      $(this).remove();
    }
  });

  // 7. Unwrap redundant single-child <g> wrappers (no meaningful attrs)
  let unwrapped = true;
  while (unwrapped) {
    unwrapped = false;
    $('g').each(function () {
      const g = $(this);
      const attribs = (this as any).attribs || {};
      const meaningfulAttrs = Object.keys(attribs).filter(
        a => !['id'].includes(a) || referencedIds.has(attribs[a] || '')
      );
      if (meaningfulAttrs.length === 0 && g.children().length <= 1) {
        g.replaceWith(g.html() || '');
        unwrapped = true;
      }
    });
  }

  // 8. Color normalization
  if (!opts.keepColors) {
    $('*').each(function () {
      const el = $(this);
      for (const attr of ['fill', 'stroke']) {
        const val = el.attr(attr);
        if (val && val !== 'none' && val !== 'currentColor' && !val.startsWith('url(')) {
          if (isColorValue(val)) {
            if (opts.mono) {
              el.attr(attr, 'currentColor');
            } else {
              // For non-mono: replace black/dark colors with currentColor, keep others
              const lower = val.toLowerCase();
              if (lower === '#000' || lower === '#000000' || lower === 'black' ||
                  lower === '#333' || lower === '#333333') {
                el.attr(attr, 'currentColor');
              }
            }
          }
        }
      }
    });
  }

  // 9. Normalize viewBox on root <svg>
  const svgRoot = $('svg');
  if (opts.viewBox) {
    svgRoot.attr('viewBox', opts.viewBox);
  } else if (!svgRoot.attr('viewBox')) {
    // Try to derive from width/height
    const w = svgRoot.attr('width');
    const h = svgRoot.attr('height');
    if (w && h) {
      const wn = parseFloat(w);
      const hn = parseFloat(h);
      if (!isNaN(wn) && !isNaN(hn)) {
        svgRoot.attr('viewBox', `0 0 ${wn} ${hn}`);
      } else {
        warnings.push('Could not derive viewBox from width/height');
      }
    } else {
      warnings.push('No viewBox and no width/height — output may not scale correctly');
    }
  }

  // 10. Remove width/height from root (let CSS handle sizing)
  svgRoot.removeAttr('width');
  svgRoot.removeAttr('height');

  // 11. Clean up xmlns noise but keep the main xmlns
  svgRoot.removeAttr('xmlns:xlink');
  svgRoot.removeAttr('xmlns:sketch');
  svgRoot.removeAttr('xmlns:serif');

  // 12. Remove empty class attributes
  $('[class=""]').removeAttr('class');

  // Extract inner SVG content
  const svg = $.xml('svg');

  return { svg, warnings };
}
