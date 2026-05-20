#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import fg from 'fast-glob';
import fs from 'node:fs';
import path from 'node:path';
import { cleanSvg } from './cleaner/index.js';
import { generateReact, generateVue, generateIndex, generateTypes } from './generator/index.js';
import { toPascalCase } from './utils/helpers.js';
import type { PipelineOptions, ProcessedIcon, SvgPipelineConfig } from './types.js';

const program = new Command();

program
  .name('svg-pipeline')
  .description('SVG icon engineering pipeline — clean, normalize, and generate components')
  .version('1.0.0')
  .argument('<input>', 'Input directory containing SVG files')
  .option('-o, --output <dir>', 'Output directory', './output')
  .option('--react', 'Generate React TSX components')
  .option('--vue', 'Generate Vue SFC components')
  .option('--svg', 'Output cleaned SVG only (default)')
  .option('--prefix <str>', 'Component name prefix', 'Icon')
  .option('--size <n>', 'Default size in px', '24')
  .option('--mono', 'Force all fills/strokes to currentColor')
  .option('--keep-colors', 'Preserve original colors')
  .option('--viewbox <str>', 'Force viewBox (e.g. "0 0 24 24")')
  .option('--dry-run', 'Preview changes without writing')
  .option('--verbose', 'Show detailed processing log')
  .action(async (input: string, rawOpts: Record<string, any>) => {
    // Load config file
    const configPath = path.resolve('.svgpipelinerc.json');
    let fileConfig: SvgPipelineConfig = {};
    if (fs.existsSync(configPath)) {
      try {
        fileConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      } catch {
        console.warn(chalk.yellow('⚠ Could not parse .svgpipelinerc.json'));
      }
    }

    // Merge: CLI > config file > defaults
    const format: 'react' | 'vue' | 'svg' = rawOpts.react
      ? 'react'
      : rawOpts.vue
        ? 'vue'
        : (fileConfig.format || 'svg');

    const opts: PipelineOptions = {
      input: path.resolve(input),
      output: path.resolve(rawOpts.output),
      format,
      prefix: rawOpts.prefix ?? fileConfig.prefix ?? 'Icon',
      size: parseInt(rawOpts.size ?? String(fileConfig.size ?? 24), 10),
      mono: rawOpts.mono ?? fileConfig.mono ?? false,
      keepColors: rawOpts.keepColors ?? fileConfig.keepColors ?? false,
      viewBox: rawOpts.viewbox ?? fileConfig.viewBox,
      dryRun: rawOpts.dryRun ?? false,
      verbose: rawOpts.verbose ?? false,
    };

    // Validate input
    if (!fs.existsSync(opts.input)) {
      console.error(chalk.red(`✗ Input directory not found: ${opts.input}`));
      process.exit(1);
    }

    // Scan for SVG files
    const pattern = path.join(opts.input, '**/*.svg').replace(/\\/g, '/');
    const files = await fg(pattern, { absolute: true });

    if (files.length === 0) {
      console.error(chalk.red(`✗ No SVG files found in ${opts.input}`));
      process.exit(1);
    }

    console.log(chalk.blue(`⬡ Found ${files.length} SVG file(s) in ${opts.input}`));
    console.log(chalk.blue(`⬡ Format: ${format} | Prefix: ${opts.prefix} | Size: ${opts.size}px`));
    if (opts.mono) console.log(chalk.blue('⬡ Mono mode: all colors → currentColor'));

    // Process each file
    const icons: ProcessedIcon[] = [];
    let warnCount = 0;

    for (const file of files.sort()) {
      const raw = fs.readFileSync(file, 'utf-8');
      const baseName = toPascalCase(path.basename(file, '.svg'));
      const name = opts.prefix + baseName;

      if (opts.verbose) {
        console.log(chalk.gray(`  → Processing ${path.relative(opts.input, file)}`));
      }

      const { svg, warnings } = cleanSvg(raw, opts);

      const icon: ProcessedIcon = {
        sourcePath: file,
        name,
        svg,
        warnings,
      };

      // Generate component if needed
      if (format === 'react') {
        icon.component = generateReact(icon, opts);
      } else if (format === 'vue') {
        icon.component = generateVue(icon, opts);
      }

      if (warnings.length > 0) {
        warnCount += warnings.length;
        if (opts.verbose) {
          for (const w of warnings) {
            console.log(chalk.yellow(`    ⚠ ${w}`));
          }
        }
      }

      icons.push(icon);
    }

    // Dry run — just report
    if (opts.dryRun) {
      console.log(chalk.cyan('\n⬡ Dry run — no files written'));
      for (const icon of icons) {
        const ext = format === 'react' ? '.tsx' : format === 'vue' ? '.vue' : '.svg';
        console.log(chalk.gray(`  ${icon.name}${ext}`));
      }
      console.log(chalk.green(`\n✓ Would generate ${icons.length} file(s)`));
      return;
    }

    // Write output
    const iconsDir = path.join(opts.output, 'icons');
    fs.mkdirSync(iconsDir, { recursive: true });

    for (const icon of icons) {
      let ext: string;
      let content: string;

      if (format === 'react') {
        ext = '.tsx';
        content = icon.component!;
      } else if (format === 'vue') {
        ext = '.vue';
        content = icon.component!;
      } else {
        ext = '.svg';
        content = icon.svg;
      }

      const outPath = path.join(iconsDir, `${icon.name}${ext}`);
      fs.writeFileSync(outPath, content, 'utf-8');

      if (opts.verbose) {
        console.log(chalk.gray(`  ✓ ${path.relative(opts.output, outPath)}`));
      }
    }

    // Generate index
    if (format !== 'svg') {
      const indexContent = generateIndex(icons, format);
      fs.writeFileSync(path.join(opts.output, 'index.ts'), indexContent, 'utf-8');

      const typesContent = generateTypes();
      fs.writeFileSync(path.join(opts.output, 'types.ts'), typesContent, 'utf-8');
    }

    // Summary
    console.log(chalk.green(`\n✓ Generated ${icons.length} icon(s) → ${opts.output}`));
    if (warnCount > 0) {
      console.log(chalk.yellow(`  ${warnCount} warning(s) — use --verbose for details`));
    }
  });

program.parse();
