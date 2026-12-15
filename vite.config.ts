/*!
 * SPDX-FileCopyrightText: 2024 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { createLibConfig } from '@nextcloud/vite-config'
import { defineConfig } from 'vitest/config'

// The declaration bundler only supports ES modules, so the CommonJS build runs as a separate pass
const isCommonJS = process.env.LIBRARY_FORMAT === 'cjs'
// The declaration bundler needs build entries, which do not exist when Vitest serves the sources
const emitDeclarations = !isCommonJS && !process.env.VITEST

export default createLibConfig(
	{
		index: `${import.meta.dirname}/lib/index.ts`,
		gettext: `${import.meta.dirname}/lib/gettext.ts`,
	},
	{
		libraryFormats: [isCommonJS ? 'cjs' : 'es'],
		DtsPluginOptions: emitDeclarations ? { vue: false } : false,
		config: defineConfig({
			build: {
				emptyOutDir: !isCommonJS,
				rolldownOptions: {
					output: {
						chunkFileNames: `chunks/[name]-[hash].${isCommonJS ? 'cjs' : 'mjs'}`,
					},
				},
			},
			test: {
				environment: 'jsdom',
				environmentOptions: {
					jsdom: {
						url: 'http://localhost',
					},
				},
				coverage: {
					reporter: ['text', 'lcov'],
				},
			},
		}),
	},
)
