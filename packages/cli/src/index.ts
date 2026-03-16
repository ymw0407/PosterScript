#!/usr/bin/env node
import { Command } from 'commander'
import { generate } from './generate.js'

const program = new Command()

program
  .name('posterscript')
  .description('PosterScript CLI — generate and manage .poster files')
  .version('0.1.0')

program
  .command('generate')
  .description('Generate a poster from a text prompt using Claude')
  .argument('<prompt>', 'Description of the poster to generate')
  .option('--out <file>', 'Output filename', 'poster.poster')
  .option('--no-open', 'Do not open in browser after generation')
  .action(async (prompt: string, options: { out: string; open: boolean }) => {
    await generate(prompt, options)
  })

program
  .command('validate')
  .description('Validate a .poster file')
  .argument('<file>', 'Path to .poster file')
  .action((_file: string) => {
    console.log('validate command is not yet implemented.')
    process.exit(1)
  })

program
  .command('render')
  .description('Open a .poster file in live preview')
  .argument('<file>', 'Path to .poster file')
  .action((_file: string) => {
    console.log('render command is not yet implemented.')
    process.exit(1)
  })

program
  .command('export')
  .description('Export a .poster file to PNG/PDF')
  .argument('<file>', 'Path to .poster file')
  .option('--format <fmt>', 'Output format (png | pdf)', 'png')
  .option('--scale <n>', 'Scale factor', '2')
  .option('--out <file>', 'Output filename')
  .action((_file: string) => {
    console.log('export command is not yet implemented.')
    process.exit(1)
  })

program.parse()
