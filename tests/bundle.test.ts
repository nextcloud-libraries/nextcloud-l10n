/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bundleTranslations, compileCatalog, GENERATED_MARKER } from '../lib/cli/bundle.ts'

const header = `msgid ""
msgstr ""
"Content-Type: text/plain; charset=UTF-8\\n"
"Plural-Forms: nplurals=2; plural=(n != 1);\\n"
`

const dePo = `${header}
msgid "Save"
msgstr "Speichern"

msgid "Untranslated"
msgstr ""

#, fuzzy
msgid "Fuzzy"
msgstr "Unscharf"

msgid "%n file"
msgid_plural "%n files"
msgstr[0] "%n Datei"
msgstr[1] "%n Dateien"

msgctxt "verb"
msgid "Open"
msgstr "Öffnen"
`

describe('compileCatalog', () => {
	it('compiles to the runtime format and drops header and untranslated entries', () => {
		expect(compileCatalog(dePo)).toStrictEqual({
			Save: 'Speichern',
			Fuzzy: 'Unscharf',
			'_%n file_::_%n files_': ['%n Datei', '%n Dateien'],
		})
	})

	it('warns about skipped message contexts', () => {
		const warn = vi.fn()
		compileCatalog(dePo, warn)
		expect(warn).toHaveBeenCalledOnce()
		expect(warn.mock.calls[0]![0]).toMatch('msgctxt')
	})

	it('keeps partially translated plurals', () => {
		const translations = compileCatalog(`${header}
msgid "%n file"
msgid_plural "%n files"
msgstr[0] "%n Datei"
msgstr[1] ""
`)
		expect(translations).toEqual({ '_%n file_::_%n files_': ['%n Datei', ''] })
	})
})

describe('bundleTranslations', () => {
	let dir: string
	let input: string
	let output: string

	beforeEach(async () => {
		dir = await mkdtemp(join(tmpdir(), 'nextcloud-l10n-'))
		input = join(dir, 'l10n')
		output = join(dir, 'out')
		await mkdir(input)
		await writeFile(join(input, 'messages.pot'), `${header}\nmsgid "Save"\nmsgstr ""\n`)
		await writeFile(join(input, 'de_DE.pot'), dePo)
		await writeFile(join(input, 'fr.po'), `${header}\nmsgid "Save"\nmsgstr "Enregistrer"\n`)
		await writeFile(join(input, 'ja.pot'), `${header}\nmsgid "Save"\nmsgstr ""\n`)
	})

	afterEach(async () => {
		await rm(dir, { recursive: true, force: true })
	})

	it('writes one module per language and the loader index', async () => {
		const result = await bundleTranslations({ input, output })

		expect(result).toEqual({ languages: ['de_DE', 'fr'], skipped: ['ja'] })
		expect((await readdir(output)).sort()).toEqual(['de_DE.mjs', 'fr.mjs', 'index.d.mts', 'index.mjs'])

		const index = await readFile(join(output, 'index.mjs'), 'utf-8')
		expect(index).toContain('"de_DE": () => import("./de_DE.mjs"),')
		expect(index).toContain('"fr": () => import("./fr.mjs"),')
	})

	it('generates importable modules', async () => {
		await bundleTranslations({ input, output })

		// Use plain Node.js as a bundler agnostic consumer of the generated modules
		const script = `const { loaders } = await import(process.argv[1])
console.log(JSON.stringify({ languages: Object.keys(loaders), fr: (await loaders.fr()).default }))`
		const stdout = execFileSync(process.execPath, ['--input-type=module', '-e', script, pathToFileURL(join(output, 'index.mjs')).href], { encoding: 'utf-8' })
		expect(JSON.parse(stdout)).toEqual({ languages: ['de_DE', 'fr'], fr: { Save: 'Enregistrer' } })
	})

	it('removes stale generated files but keeps foreign files', async () => {
		await mkdir(output)
		await writeFile(join(output, 'it.mjs'), `${GENERATED_MARKER}\nexport default {}\n`)
		await writeFile(join(output, 'custom.mjs'), 'export default 42\n')

		await bundleTranslations({ input, output })

		const files = await readdir(output)
		expect(files).not.toContain('it.mjs')
		expect(files).toContain('custom.mjs')
	})

	it('escapes characters that are unsafe in generated code', async () => {
		await writeFile(join(input, 'fr.po'), `${header}\nmsgid "</script><b>"\nmsgstr "</script>\u2028\u2029"\n`)
		await bundleTranslations({ input, output })

		const code = await readFile(join(output, 'fr.mjs'), 'utf-8')
		expect(code).not.toMatch(/[<>\u2028\u2029]/)

		const script = `const { default: fr } = await import(process.argv[1])
console.log(JSON.stringify(fr))`
		const stdout = execFileSync(process.execPath, ['--input-type=module', '-e', script, pathToFileURL(join(output, 'fr.mjs')).href], { encoding: 'utf-8' })
		expect(JSON.parse(stdout)).toEqual({ '</script><b>': '</script>\u2028\u2029' })
	})

	it.each([
		'de (copy).po',
		'de?raw.po',
		'README.po',
	])('fails on invalid language code in file name "%s"', async (file) => {
		await writeFile(join(input, file), `${header}\nmsgid "Save"\nmsgstr "Speichern"\n`)
		await expect(bundleTranslations({ input, output })).rejects.toThrow('Invalid language code')
	})

	it('fails on duplicated languages', async () => {
		await writeFile(join(input, 'fr.pot'), `${header}\nmsgid "Save"\nmsgstr "Enregistrer"\n`)
		await expect(bundleTranslations({ input, output })).rejects.toThrow('fr')
	})
})
