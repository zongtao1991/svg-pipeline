import { describe, it, expect } from 'vitest';
import { cleanSvg } from '../src/cleaner/index.js';
import { toPascalCase, isColorValue } from '../src/utils/helpers.js';
import { generateReact, generateVue, generateIndex } from '../src/generator/index.js';
import type { PipelineOptions, ProcessedIcon } from '../src/types.js';

const defaultOpts: PipelineOptions = {
  input: '', output: '', format: 'svg', prefix: 'Icon',
  size: 24, mono: false, keepColors: false, dryRun: false, verbose: false,
};

// --- Helpers ---

describe('toPascalCase', () => {
  it('converts kebab-case', () => {
    expect(toPascalCase('arrow-left.svg')).toBe('ArrowLeft');
  });
  it('converts snake_case', () => {
    expect(toPascalCase('icon_home_filled.svg')).toBe('IconHomeFilled');
  });
  it('handles single word', () => {
    expect(toPascalCase('search.svg')).toBe('Search');
  });
});

describe('isColorValue', () => {
  it('detects hex colors', () => {
    expect(isColorValue('#000')).toBe(true);
    expect(isColorValue('#ff6b6b')).toBe(true);
  });
  it('detects named colors', () => {
    expect(isColorValue('black')).toBe(true);
    expect(isColorValue('red')).toBe(true);
  });
  it('rejects non-colors', () => {
    expect(isColorValue('none')).toBe(false);
    expect(isColorValue('url(#grad)')).toBe(false);
  });
});

// --- Cleaner ---

describe('cleanSvg', () => {
  it('removes metadata, title, desc', () => {
    const input = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
      <title>test</title><desc>desc</desc><metadata>meta</metadata>
      <path d="M0 0h24v24H0z"/>
    </svg>`;
    const { svg } = cleanSvg(input, defaultOpts);
    expect(svg).not.toContain('<title>');
    expect(svg).not.toContain('<desc>');
    expect(svg).not.toContain('<metadata>');
  });

  it('removes data-name attributes', () => {
    const input = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
      <g data-name="Layer 1"><path d="M0 0"/></g>
    </svg>`;
    const { svg } = cleanSvg(input, defaultOpts);
    expect(svg).not.toContain('data-name');
  });

  it('removes empty defs', () => {
    const input = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
      <defs></defs><path d="M0 0"/>
    </svg>`;
    const { svg } = cleanSvg(input, defaultOpts);
    expect(svg).not.toContain('<defs');
  });

  it('preserves defs with content (gradients)', () => {
    const input = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
      <defs><linearGradient id="g1"><stop offset="0%"/></linearGradient></defs>
      <path fill="url(#g1)" d="M0 0"/>
    </svg>`;
    const { svg } = cleanSvg(input, defaultOpts);
    expect(svg).toContain('linearGradient');
    expect(svg).toContain('id="g1"');
  });

  it('replaces black fill with currentColor', () => {
    const input = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
      <path fill="#000000" d="M0 0"/>
    </svg>`;
    const { svg } = cleanSvg(input, defaultOpts);
    expect(svg).toContain('fill="currentColor"');
    expect(svg).not.toContain('#000000');
  });

  it('mono mode replaces all colors', () => {
    const input = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
      <path fill="#ff6b6b" d="M0 0"/>
      <path fill="#00ff00" d="M1 1"/>
    </svg>`;
    const { svg } = cleanSvg(input, { ...defaultOpts, mono: true });
    expect(svg).not.toContain('#ff6b6b');
    expect(svg).not.toContain('#00ff00');
    expect(svg.match(/currentColor/g)?.length).toBe(2);
  });

  it('keepColors preserves all colors', () => {
    const input = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
      <path fill="#000000" d="M0 0"/>
    </svg>`;
    const { svg } = cleanSvg(input, { ...defaultOpts, keepColors: true });
    expect(svg).toContain('#000000');
  });

  it('removes width/height, keeps viewBox', () => {
    const input = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
      <path d="M0 0"/>
    </svg>`;
    const { svg } = cleanSvg(input, defaultOpts);
    expect(svg).toContain('viewBox="0 0 48 48"');
    expect(svg).not.toMatch(/\swidth="/);
    expect(svg).not.toMatch(/\sheight="/);
  });

  it('derives viewBox from width/height if missing', () => {
    const input = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32">
      <path d="M0 0"/>
    </svg>`;
    const { svg } = cleanSvg(input, defaultOpts);
    expect(svg).toContain('viewBox="0 0 32 32"');
  });

  it('preserves referenced IDs (clip-path)', () => {
    const input = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
      <defs><clipPath id="c1"><rect width="24" height="24"/></clipPath></defs>
      <g clip-path="url(#c1)"><path d="M0 0"/></g>
    </svg>`;
    const { svg } = cleanSvg(input, defaultOpts);
    expect(svg).toContain('id="c1"');
  });
});

// --- Generator ---

describe('generateReact', () => {
  it('produces valid TSX', () => {
    const icon: ProcessedIcon = {
      sourcePath: 'test.svg', name: 'IconArrow',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0"/></svg>',
      warnings: [],
    };
    const tsx = generateReact(icon, defaultOpts);
    expect(tsx).toContain('export function IconArrow');
    expect(tsx).toContain('viewBox="0 0 24 24"');
    expect(tsx).toContain('size = 24');
  });
});

describe('generateVue', () => {
  it('produces valid SFC', () => {
    const icon: ProcessedIcon = {
      sourcePath: 'test.svg', name: 'IconHome',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0"/></svg>',
      warnings: [],
    };
    const sfc = generateVue(icon, defaultOpts);
    expect(sfc).toContain('<script setup lang="ts">');
    expect(sfc).toContain('viewBox="0 0 24 24"');
    expect(sfc).toContain('<template>');
  });
});

describe('generateIndex', () => {
  it('generates barrel exports for react', () => {
    const icons: ProcessedIcon[] = [
      { sourcePath: '', name: 'IconA', svg: '', warnings: [] },
      { sourcePath: '', name: 'IconB', svg: '', warnings: [] },
    ];
    const idx = generateIndex(icons, 'react');
    expect(idx).toContain("export { IconA } from './icons/IconA'");
    expect(idx).toContain("export { IconB } from './icons/IconB'");
  });
});
