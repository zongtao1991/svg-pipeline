import type { PipelineOptions, ProcessedIcon } from '../types.js';

/** Generate React TSX component */
export function generateReact(icon: ProcessedIcon, opts: PipelineOptions): string {
  const { name, svg } = icon;
  // Extract inner content and viewBox from cleaned SVG
  const viewBoxMatch = svg.match(/viewBox="([^"]+)"/);
  const viewBox = viewBoxMatch?.[1] || '0 0 24 24';

  // Extract everything between <svg ...> and </svg>
  const innerMatch = svg.match(/<svg[^>]*>([\s\S]*)<\/svg>/);
  const inner = innerMatch?.[1]?.trim() || '';

  // Convert SVG attributes to JSX (kebab-case → camelCase for React)
  const jsxInner = svgToJsx(inner);

  return `import type { SVGProps } from 'react';

interface ${name}Props extends SVGProps<SVGSVGElement> {
  size?: number | string;
}

export function ${name}({ size = ${opts.size}, ...props }: ${name}Props) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="${viewBox}"
      width={size}
      height={size}
      fill="currentColor"
      {...props}
    >
      ${jsxInner}
    </svg>
  );
}

export default ${name};
`;
}

/** Generate Vue SFC component */
export function generateVue(icon: ProcessedIcon, opts: PipelineOptions): string {
  const { name, svg } = icon;
  const viewBoxMatch = svg.match(/viewBox="([^"]+)"/);
  const viewBox = viewBoxMatch?.[1] || '0 0 24 24';

  const innerMatch = svg.match(/<svg[^>]*>([\s\S]*)<\/svg>/);
  const inner = innerMatch?.[1]?.trim() || '';

  return `<script setup lang="ts">
defineProps<{
  size?: number | string;
}>();
</script>

<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="${viewBox}"
    :width="size ?? ${opts.size}"
    :height="size ?? ${opts.size}"
    fill="currentColor"
    v-bind="$attrs"
  >
    ${inner}
  </svg>
</template>
`;
}

/** Generate barrel index.ts */
export function generateIndex(icons: ProcessedIcon[], format: 'react' | 'vue' | 'svg'): string {
  if (format === 'svg') {
    // For SVG-only output, just list the files
    return icons
      .map(i => `// ${i.name}.svg`)
      .join('\n') + '\n';
  }

  const ext = format === 'vue' ? '.vue' : '';
  return icons
    .map(i => `export { ${i.name} } from './icons/${i.name}${ext}';`)
    .join('\n') + '\n';
}

/** Generate shared types file */
export function generateTypes(): string {
  return `export interface IconProps {
  size?: number | string;
  className?: string;
  color?: string;
}
`;
}

// --- Helpers ---

/** Convert SVG attribute names to JSX camelCase */
function svgToJsx(svgStr: string): string {
  const attrMap: Record<string, string> = {
    'clip-path': 'clipPath',
    'clip-rule': 'clipRule',
    'fill-opacity': 'fillOpacity',
    'fill-rule': 'fillRule',
    'stroke-dasharray': 'strokeDasharray',
    'stroke-dashoffset': 'strokeDashoffset',
    'stroke-linecap': 'strokeLinecap',
    'stroke-linejoin': 'strokeLinejoin',
    'stroke-miterlimit': 'strokeMiterlimit',
    'stroke-opacity': 'strokeOpacity',
    'stroke-width': 'strokeWidth',
    'font-family': 'fontFamily',
    'font-size': 'fontSize',
    'font-weight': 'fontWeight',
    'text-anchor': 'textAnchor',
    'text-decoration': 'textDecoration',
    'dominant-baseline': 'dominantBaseline',
    'alignment-baseline': 'alignmentBaseline',
    'stop-color': 'stopColor',
    'stop-opacity': 'stopOpacity',
    'flood-color': 'floodColor',
    'flood-opacity': 'floodOpacity',
    'color-interpolation': 'colorInterpolation',
    'color-interpolation-filters': 'colorInterpolationFilters',
  };

  let result = svgStr;
  for (const [kebab, camel] of Object.entries(attrMap)) {
    // Only replace when it's an attribute (preceded by space or newline)
    result = result.replace(new RegExp(`(\\s)${kebab}=`, 'g'), `$1${camel}=`);
  }

  // class → className
  result = result.replace(/(\s)class=/g, '$1className=');

  return result;
}
