/*!
 * SPDX-FileCopyrightText: 2024 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { createLibConfig } from '@nextcloud/vite-config'
import { defineConfig } from 'vitest/config'

export default createLibConfig(
	{
		index: `${__dirname}/lib/index.ts`,
		gettext: `${__dirname}/lib/gettext.ts`,
	},
	{
		libraryFormats: ['cjs', 'es'],
		DTSPluginOptions: {
			rollupTypes: true,
		},
		config: defineConfig({
			plugins: [
				{
					// keep one output module per source module so bundlers can drop e.g. DOMPurify if only locale helpers are used
					name: 'preserve-modules',
					outputOptions: (output) => ({ ...output, preserveModules: true, preserveModulesRoot: 'lib' }),
				},
			],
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
