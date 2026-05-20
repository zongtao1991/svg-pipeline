export interface PipelineOptions {
  input: string;
  output: string;
  format: 'svg' | 'react' | 'vue';
  prefix: string;
  size: number;
  mono: boolean;
  keepColors: boolean;
  viewBox?: string;
  dryRun: boolean;
  verbose: boolean;
}

export interface ProcessedIcon {
  /** Original file path */
  sourcePath: string;
  /** Component/file name (PascalCase) */
  name: string;
  /** Cleaned SVG string */
  svg: string;
  /** Generated component code (if react/vue) */
  component?: string;
  /** Processing warnings */
  warnings: string[];
}

export interface SvgPipelineConfig {
  prefix?: string;
  size?: number;
  mono?: boolean;
  keepColors?: boolean;
  viewBox?: string;
  format?: 'svg' | 'react' | 'vue';
}
