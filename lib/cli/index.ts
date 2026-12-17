#!/usr/bin/env node
/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

/* eslint-disable no-console */

import { relative } from 'node:path'
import { parseArgs } from 'node:util'

const USAGE = `Usage: nextcloud-l10n bundle <input-dir> --output <output-dir>

Compile the gettext files (<language>.po / <language>.pot) of <input-dir>
into one JavaScript module per language and an index with lazy loaders.
Use it together with \`loadGettext\` from '@nextcloud/l10n/gettext',
so only the translations of the current user's language are loaded.

Options:
  -o, --output <dir>  Directory for the generated modules (required)
  -h, --help          Show this help`

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		output: { type: 'string', short: 'o' },
		help: { type: 'boolean', short: 'h' },
	},
})

const [command, input, ...rest] = positionals
if (values.help) {
	console.log(USAGE)
	process.exit(0)
}
if (command !== 'bundle' || !input || !values.output || rest.length > 0) {
	console.error(USAGE)
	process.exit(1)
}

// gettext-parser is an optional peer dependency, only needed for the CLI
const { bundleTranslations } = await import('./bundle.ts').catch((error) => {
	if (error?.code === 'ERR_MODULE_NOT_FOUND' && String(error.message).includes('gettext-parser')) {
		console.error('error: The `gettext-parser` package is required, install it with `npm install --save-dev gettext-parser`')
		process.exit(1)
	}
	throw error
})

try {
	const { languages, skipped } = await bundleTranslations({
		input,
		output: values.output,
		warn: (message) => console.warn(`warning: ${message}`),
	})
	console.log(`Bundled ${languages.length} language(s) into ${relative(process.cwd(), values.output) || '.'}`)
	if (skipped.length > 0) {
		console.log(`Skipped ${skipped.length} language(s) without translations: ${skipped.join(', ')}`)
	}
} catch (error) {
	console.error(`error: ${(error as Error).message}`)
	process.exit(1)
}
