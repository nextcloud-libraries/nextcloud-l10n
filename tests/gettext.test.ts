/*!
 * SPDX-FileCopyrightText: 2023 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { po } from 'gettext-parser'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getGettextBuilder, loadGettext, resolveLanguage } from '../lib/gettext.ts'
import { setLanguage } from '../lib/locale.ts'

describe('gettext', () => {
	beforeEach(() => {
		setLanguage('en')
		vi.spyOn(console, 'debug')
			.mockImplementation(() => {})
	})

	it('falls back to the original string', () => {
		const gt = getGettextBuilder()
			.setLanguage('de')
			.build()

		const translation = gt.gettext('Settings')

		expect(translation).toEqual('Settings')
	})

	it('does not log in production', () => {
		const gt = getGettextBuilder()
			.setLanguage('de')
			.build()

		gt.gettext('Settings')

		expect(console.debug).not.toHaveBeenCalled()
	})

	it('has optional debug logs', () => {
		const gt = getGettextBuilder()
			.setLanguage('de')
			.enableDebugMode()
			.build()

		gt.gettext('Settings')

		expect(console.debug).toHaveBeenCalled()
	})

	it('falls back to the original singular string', () => {
		const gt = getGettextBuilder()
			.setLanguage('en')
			.build()

		const translated = gt.ngettext('%n Setting', '%n Settings', 1)

		expect(translated).toEqual('1 Setting')
	})

	it('falls back to the original plural string', () => {
		const gt = getGettextBuilder()
			.setLanguage('en')
			.build()

		const translated = gt.ngettext('%n Setting', '%n Settings', 2)

		expect(translated).toEqual('2 Settings')
	})

	it('used nextcloud-style placeholder replacement', () => {
		const gt = getGettextBuilder()
			.setLanguage('de')
			.build()

		const translation = gt.gettext('I wish Nextcloud were written in {lang}', {
			lang: 'Rust',
		})

		expect(translation).toEqual('I wish Nextcloud were written in Rust')
	})

	it('is fault tolerant to invalid placeholders', () => {
		const gt = getGettextBuilder()
			.setLanguage('de')
			.build()

		const translation = gt.gettext('This is {value}', {
			// @ts-expect-error We check the fault tolerance so this will be a typescript issue
			value: false,
		})

		expect(translation).toEqual('This is {value}')
	})

	it('used nextcloud-style placeholder replacement for plurals', () => {
		const gt = getGettextBuilder()
			.setLanguage('de')
			.build()

		const translation = gt.ngettext('%n {what} Setting', '%n {what} Settings', 2, {
			what: 'test',
		})

		expect(translation).toEqual('2 test Settings')
	})

	it('translates', () => {
		const pot = `msgid ""
msgstr ""
"Last-Translator: Translator, 2020\n"
"Content-Type: text/plain; charset=UTF-8\n"
"Language: sv\n"
"Plural-Forms: nplurals=2; plural=(n != 1);\n"

msgid "abc"
msgstr "def"
`
		const gt = getGettextBuilder()
			.setLanguage('sv')
			.addTranslation('sv', po.parse(pot))
			.build()

		const translation = gt.gettext('abc')

		expect(translation).toEqual('def')
	})

	it('translates plurals', () => {
		// From https://www.gnu.org/software/gettext/manual/html_node/Translating-plural-forms.html
		const pot = `msgid ""
msgstr ""
"Last-Translator: Translator, 2020\n"
"Content-Type: text/plain; charset=UTF-8\n"
"Language: sv\n"
"Plural-Forms: nplurals=2; plural=(n != 1);\n"

msgid "One file removed"
msgid_plural "%n files removed"
msgstr[0] "%n slika uklonjenih"
msgstr[1] "%n slika uklonjenih"
msgstr[2] "%n slika uklonjenih"
`
		const gt = getGettextBuilder()
			.setLanguage('sv')
			.addTranslation('sv', po.parse(pot))
			.build()

		const translation = gt.ngettext('One file removed', '%n files removed', 2)

		expect(translation).toEqual('2 slika uklonjenih')
	})

	it('falls back to english', () => {
		const pot = `msgid ""
msgstr ""
"Last-Translator: Translator, 2023\n"
"Content-Type: text/plain; charset=UTF-8\n"
"Language: en\n"
"Plural-Forms: nplurals=2; plural=(n != 1);\n"

msgid "abc"
msgstr "xyz"
`
		// Do not set local explicitly, so 'en' should be used
		const gt = getGettextBuilder()
			.addTranslation('en', po.parse(pot))
			.build()

		const translation = gt.gettext('abc')

		expect(translation).toEqual('xyz')
	})

	it('does not escape special chars', () => {
		const gt = getGettextBuilder()
			.setLanguage('de')
			.build()

		const translation = gt.gettext('test & stuff')

		expect(translation).toEqual('test & stuff')
	})

	it('translates plurals for a detected language with region', () => {
		const pot = `msgid ""
msgstr ""
"Last-Translator: Translator, 2020\n"
"Content-Type: text/plain; charset=UTF-8\n"
"Language: de_DE\n"
"Plural-Forms: nplurals=2; plural=(n != 1);\n"

msgid "%n file removed"
msgid_plural "%n files removed"
msgstr[0] "%n Datei entfernt"
msgstr[1] "%n Dateien entfernt"
`
		// this is what Nextcloud sets as the language of the document
		setLanguage('de-DE')
		const gt = getGettextBuilder()
			.detectLanguage()
			.addTranslation('de_DE', po.parse(pot))
			.build()

		expect(gt.ngettext('%n file removed', '%n files removed', 1)).toEqual('1 Datei entfernt')
		expect(gt.ngettext('%n file removed', '%n files removed', 2)).toEqual('2 Dateien entfernt')
	})

	it('translates plurals for a detected language with region', () => {
		const pot = `msgid ""
msgstr ""
"Last-Translator: Translator, 2020\n"
"Content-Type: text/plain; charset=UTF-8\n"
"Language: de_DE\n"
"Plural-Forms: nplurals=2; plural=(n != 1);\n"

msgid "%n file removed"
msgid_plural "%n files removed"
msgstr[0] "%n Datei entfernt"
msgstr[1] "%n Dateien entfernt"
`
		// this is what Nextcloud sets as the language of the document
		const gt = getGettextBuilder()
			.setLanguage('de-DE')
			.addTranslation('de_DE', po.parse(pot))
			.build()

		expect(gt.ngettext('%n file removed', '%n files removed', 1)).toEqual('1 Datei entfernt')
		expect(gt.ngettext('%n file removed', '%n files removed', 2)).toEqual('2 Dateien entfernt')
	})

	it('can autodetect the language', () => {
		const pot = `msgid ""
msgstr ""
"Last-Translator: Translator, 2020\n"
"Content-Type: text/plain; charset=UTF-8\n"
"Language: sv\n"
"Plural-Forms: nplurals=2; plural=(n != 1);\n"

msgid "abc"
msgstr "correct"
`

		const potEn = `msgid ""
msgstr ""
"Last-Translator: Translator, 2020\n"
"Content-Type: text/plain; charset=UTF-8\n"
"Language: en\n"
"Plural-Forms: nplurals=2; plural=(n != 1);\n"

msgid "abc"
msgstr "incorrect"
`
		setLanguage('sv')
		const gt = getGettextBuilder()
			.addTranslation('sv', po.parse(pot))
			.addTranslation('en', po.parse(potEn))
			.detectLanguage()
			.build()

		const translation = gt.gettext('abc')

		expect(translation).toEqual('correct')
	})

	it('does not use the header of the translation file as translation', () => {
		const pot = `msgid ""
msgstr ""
"Last-Translator: Translator, 2020\n"
"Content-Type: text/plain; charset=UTF-8\n"
"Language: sv\n"
"Plural-Forms: nplurals=2; plural=(n != 1);\n"

msgid "abc"
msgstr "def"
`
		const gt = getGettextBuilder()
			.setLanguage('sv')
			.addTranslation('sv', po.parse(pot))
			.build()

		expect(gt.gettext('')).toEqual('')
		expect(gt.gettext('abc')).toEqual('def')
	})

	it('does not replace the number placeholder without a number', () => {
		const gt = getGettextBuilder()
			.setLanguage('en')
			.build()

		expect(gt.gettext('Use %n as placeholder')).toEqual('Use %n as placeholder')
	})

	it('can add translations afterwards', () => {
		const pot = `msgid ""
msgstr ""
"Last-Translator: Translator, 2020\n"
"Content-Type: text/plain; charset=UTF-8\n"
"Language: sv\n"
"Plural-Forms: nplurals=2; plural=(n != 1);\n"

msgid "abc"
msgstr "def"
`
		const gt = getGettextBuilder()
			.setLanguage('sv')
			.build()

		expect(gt.gettext('abc')).toBe('abc')

		gt.addTranslations(po.parse(pot))

		expect(gt.gettext('abc')).toBe('def')
	})

	it('can disable escaping for a single placeholder', () => {
		const gt = getGettextBuilder()
			.setLanguage('en')
			.build()
		const name = { value: 'Tom & Jerry', escape: false }

		expect(gt.gettext('Copy to {name}', { name })).toBe('Copy to Tom & Jerry')
		expect(gt.ngettext('%n file in {name}', '%n files in {name}', 2, { name })).toBe('2 files in Tom & Jerry')
	})
})

describe('resolveLanguage', () => {
	const available = ['de', 'de_DE', 'fr', 'pt_BR', 'sr@latin', 'zh_Hant']

	it.each([
		['de', 'de'],
		['de-DE', 'de_DE'],
		['de_DE', 'de_DE'],
		['de-AT', 'de'],
		['FR-fr', 'fr'],
		['pt-BR', 'pt_BR'],
		['sr-Latn', 'sr@latin'],
		['zh-Hant-HK', 'zh_Hant'],
	])('resolves %s to %s', (language, expected) => {
		expect(resolveLanguage(language, available)).toBe(expected)
	})

	it('never resolves to a more specific language', () => {
		expect(resolveLanguage('pt', available)).toBeUndefined()
		expect(resolveLanguage('de', ['de_DE'])).toBeUndefined()
	})

	it('returns undefined for unknown languages', () => {
		expect(resolveLanguage('en', available)).toBeUndefined()
	})
})

describe('loadGettext', () => {
	const de = {
		Save: 'Speichern',
		'_%n file_::_%n files_': ['%n Datei', '%n Dateien'],
	}

	it('only loads the requested language', async () => {
		const loaders = {
			de: vi.fn(async () => ({ default: de })),
			fr: vi.fn(async () => ({ default: { Save: 'Enregistrer' } })),
		}

		const gt = await loadGettext(loaders, 'de-AT')

		expect(loaders.de).toHaveBeenCalledOnce()
		expect(loaders.fr).not.toHaveBeenCalled()
		expect(gt.gettext('Save')).toBe('Speichern')
		expect(gt.ngettext('%n file', '%n files', 1)).toBe('1 Datei')
		expect(gt.ngettext('%n file', '%n files', 2)).toBe('2 Dateien')
	})

	it('uses the current language by default', async () => {
		setLanguage('de')
		const gt = await loadGettext({ de: async () => ({ default: de }) })
		expect(gt.gettext('Save')).toBe('Speichern')
	})

	it('falls back to the original strings without matching language', async () => {
		const loader = vi.fn(async () => ({ default: de }))
		const gt = await loadGettext({ de: loader }, 'en')

		expect(loader).not.toHaveBeenCalled()
		expect(gt.gettext('Save')).toBe('Save')
		expect(gt.ngettext('%n file', '%n files', 2)).toBe('2 files')
	})

	it('falls back to the original strings if loading fails', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
		const gt = await loadGettext({ de: () => Promise.reject(new Error('offline')) }, 'de')

		expect(gt.gettext('Save')).toBe('Save')
		expect(warn).toHaveBeenCalledOnce()
	})

	it('does not share the loaded translations between instances', async () => {
		const loaders = { de: async () => ({ default: de }) }
		const gt = await loadGettext(loaders, 'de')
		gt.addTranslations(po.parse(`msgid ""
msgstr ""
"Content-Type: text/plain; charset=UTF-8\\n"

msgid "Save"
msgstr "Sichern"
`))

		expect(gt.gettext('Save')).toBe('Sichern')
		expect((await loadGettext(loaders, 'de')).gettext('Save')).toBe('Speichern')
	})
})
