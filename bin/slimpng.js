#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { globby } from 'globby';
import pLimit from 'p-limit';
import path from 'path';
import fs from 'fs';
import { compressFile, formatBytes, resolveOutputPath } from '../src/compress.js';

// ─── ASCII Banner ────────────────────────────────────────────────────────────

const banner = `
${chalk.cyan.bold('  ███████╗██╗     ██╗███╗   ███╗██████╗ ███╗   ██╗ ██████╗')}
${chalk.cyan.bold('  ██╔════╝██║     ██║████╗ ████║██╔══██╗████╗  ██║██╔════╝')}
${chalk.cyan('  ███████╗██║     ██║██╔████╔██║██████╔╝██╔██╗ ██║██║  ███╗')}
${chalk.cyan('  ╚════██║██║     ██║██║╚██╔╝██║██╔═══╝ ██║╚██╗██║██║   ██║')}
${chalk.cyan.bold('  ███████║███████╗██║██║ ╚═╝ ██║██║     ██║ ╚████║╚██████╔╝')}
${chalk.cyan.bold('  ╚══════╝╚══════╝╚═╝╚═╝     ╚═╝╚═╝     ╚═╝  ╚═══╝ ╚═════╝')}
${chalk.gray('  PNG compression — compress PNG files in your terminal\n')}`;

// ─── Program ─────────────────────────────────────────────────────────────────

const program = new Command();

program
  .name('slimpng')
  .description('Fast PNG compression CLI')
  .version('1.1.0');

// ─── compress command ─────────────────────────────────────────────────────────

program
  .argument('<input...>', 'PNG files or directories to compress')
  .option('-o, --output <dir>', 'output directory (default: alongside source)')
  .option('-q, --quality <number>', 'compression quality 0–100 (default: 80)', '80')
  .option('-c, --concurrency <number>', 'number of files to process at once (default: 4)', '4')
  .option('-r, --replace', 'overwrite original files instead of creating .min.png')
  .option('--no-banner', 'suppress the banner')
  .action(async (inputs, opts) => {

    if (opts.banner) console.log(banner);

    const quality = parseInt(opts.quality, 10);
    if (isNaN(quality) || quality < 0 || quality > 100) {
      console.error(chalk.red('  ✖ Quality must be a number between 0 and 100'));
      process.exit(1);
    }

    const concurrency = parseInt(opts.concurrency, 10);
    if (isNaN(concurrency) || concurrency < 1) {
      console.error(chalk.red('  ✖ Concurrency must be a positive number'));
      process.exit(1);
    }

    // ── Resolve all input files ──────────────────────────────────────────────
    const patterns = inputs.flatMap((input) => {
      const abs = path.resolve(input);
      if (fs.statSync(abs, { throwIfNoEntry: false })?.isDirectory()) {
        return [`${abs}/**/*.png`];
      }
      return [abs];
    });

    const pngFiles = await globby(patterns, { absolute: true });

    if (pngFiles.length === 0) {
      console.error(chalk.red('  ✖ No PNG files found.\n'));
      process.exit(1);
    }

    console.log(
      chalk.gray(
        `  Found ${chalk.white.bold(pngFiles.length)} PNG file(s) — quality: ${chalk.white.bold(quality)} · concurrency: ${chalk.white.bold(concurrency)}\n`
      )
    );

    // ── Process files in parallel ───────────────────────────────────────────
    const limit = pLimit(concurrency);
    const outputDir = opts.output ? path.resolve(opts.output) : null;

    const spinner = ora({ text: chalk.gray('  Compressing...'), spinner: 'dots' }).start();

    const results = await Promise.all(
      pngFiles.map((inputPath) =>
        limit(async () => {
          const outputPath = resolveOutputPath(inputPath, outputDir, opts.replace);
          try {
            const stats = await compressFile(inputPath, outputPath, { quality });
            return { inputPath, outputPath, ...stats, error: null };
          } catch (err) {
            return { inputPath, outputPath, error: err };
          }
        })
      )
    );

    spinner.stop();

    let totalInput = 0;
    let totalOutput = 0;
    let successCount = 0;
    let skipCount = 0;

    for (const r of results) {
      const rel = path.relative(process.cwd(), r.inputPath);

      if (r.error) {
        console.log(chalk.red('  ✖') + '  ' + chalk.white(rel) + chalk.red(`  Error: ${r.error.message}`));
      } else if (r.savedBytes <= 0) {
        console.log(chalk.yellow('  ⊘') + '  ' + chalk.white(rel) + chalk.gray('  Already optimized — skipped'));
        totalInput += r.inputSize;
        totalOutput += r.outputSize;
        skipCount++;
      } else {
        const outRel = path.relative(process.cwd(), r.outputPath);
        console.log(
          chalk.green('  ✔') + '  ' +
          chalk.white(rel) + chalk.gray('  →  ') + chalk.cyan(outRel) +
          '  ' + chalk.gray(formatBytes(r.inputSize)) + chalk.gray(' → ') +
          chalk.green(formatBytes(r.outputSize)) +
          '  ' + chalk.greenBright.bold(`-${r.savedPercent}%`)
        );
        totalInput += r.inputSize;
        totalOutput += r.outputSize;
        successCount++;
      }
    }

    // ── Summary ──────────────────────────────────────────────────────────────
    const totalSaved = totalInput - totalOutput;
    const totalPercent = totalInput > 0 ? ((totalSaved / totalInput) * 100).toFixed(1) : 0;

    console.log('');
    console.log(chalk.gray('  ─────────────────────────────────────────────'));
    console.log(
      `  ${chalk.green.bold('Done!')}  ` +
      chalk.gray(`${successCount} compressed  ·  ${skipCount} skipped`)
    );

    if (successCount > 0) {
      console.log(
        `  ${chalk.gray('Saved')} ${chalk.greenBright.bold(formatBytes(totalSaved))} ` +
        chalk.gray(`(${totalPercent}% reduction)  `) +
        chalk.gray(`${formatBytes(totalInput)} → ${formatBytes(totalOutput)}`)
      );
    }

    console.log(chalk.gray('  ─────────────────────────────────────────────\n'));
  });

// ─── Parse ────────────────────────────────────────────────────────────────────

program.parse(process.argv);
