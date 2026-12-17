/*!
 * SPDX-FileCopyrightText: 2023 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { setLanguage, setLocale } from '../lib/locale.ts'
import {
	getPlural,
	n,
	register,
	t,
	translate,
	translatePlural,
	unregister,
} from '../lib/translation.ts'

describe('translate', () => {
	const mockWindowDE = () => {
		globalThis._oc_l10n_registry_translations = {
			core: {
				'Hello world!': 'Hallo Welt!',
				'Hello {name}': 'Hallo {name}',
				'_download %n file_::_download %n files_': [
					'Lade %n Datei herunter',
					'Lade %n Dateien herunter',
				],
				'_download %n file from {url}_::_download %n files from {url}_': [
					'Lade %n Datei von {url} herunter',
					'Lade %n Dateien von {url} herunter',
				],
			},
		}
		globalThis._oc_l10n_registry_plural_functions = {
			core: (t) => t === 1 ? 0 : 1,
		}
		setLocale('de')
	}

	beforeAll(mockWindowDE)

	it('without placeholder HTML escaping', () => {
		const text = 'Hello {name}'
		const translation = translate('core', text, { name: '<del>Name</del>' }, undefined, { escape: false })
		expect(translation).toBe('Hallo <del>Name</del>')
	})

	it('without placeholder HTML escaping on links', () => {
		const text = 'Hello {start}Nextcloud{end}'
		const translation = translate('core', text, { start: '<a href="https://nextcloud.com">', end: '</a>' }, undefined, { escape: false })
		expect(translation).toBe('Hello <a href="https://nextcloud.com">Nextcloud</a>')
	})

	it('with placeholder HTML escaping', () => {
		const text = 'Hello {name}'
		const translation = translate('core', text, { name: '<del>Name</del>' })
		expect(translation).toBe('Hallo &lt;del&gt;Name&lt;/del&gt;')
	})

	it('with global placeholder HTML escaping and enabled on parameter', () => {
		const text = 'Hello {name}'
		const translation = translate('core', text, { name: { value: '<del>Name</del>', escape: true } }, undefined, { escape: true })
		expect(translation).toBe('Hallo &lt;del&gt;Name&lt;/del&gt;')
	})

	it('with global placeholder HTML escaping but disabled on parameter', () => {
		const text = 'Hello {name}'
		const translation = translate('core', text, { name: { value: '<del>Name</del>', escape: false } }, undefined, { escape: true })
		expect(translation).toBe('Hallo <del>Name</del>')
	})

	it('without global placeholder HTML escaping but enabled on parameter', () => {
		const text = 'Hello {name}'
		const translation = translate('core', text, { name: { value: '<del>Name</del>', escape: true } }, undefined, { escape: false })
		expect(translation).toBe('Hallo &lt;del&gt;Name&lt;/del&gt;')
	})

	it('without global placeholder HTML escaping and disabled on parameter', () => {
		const text = 'Hello {name}'
		const translation = translate('core', text, { name: { value: '<del>Name</del>', escape: false } }, undefined, { escape: false })
		expect(translation).toBe('Hallo <del>Name</del>')
	})

	it('with global placeholder HTML escaping and invalid per-parameter escaping', () => {
		const text = 'Hello {name}'
		// @ts-expect-error We test calling it with an invalid value (missing)
		const translation = translate('core', text, { name: { value: '<del>Name</del>' } }, undefined, { escape: true })
		// `escape` needs to be an boolean, otherwise we fallback to `false` to prevent security issues
		// So in this case `undefined` is falsy but we still enforce escaping as we only accept `false`
		expect(translation).toBe('Hallo &lt;del&gt;Name&lt;/del&gt;')
	})

	it('witout global placeholder HTML escaping and invalid per-parameter escaping', () => {
		const text = 'Hello {name}'
		// @ts-expect-error We test calling it with an invalid value
		const translation = translate('core', text, { name: { value: '<del>Name</del>', escape: 0 } }, undefined, { escape: false })
		// `escape` needs to be an boolean, otherwise we fallback to `false` to prevent security issues
		expect(translation).toBe('Hallo &lt;del&gt;Name&lt;/del&gt;')
	})

	it('without placeholder XSS sanitizing', () => {
		const text = 'Hello {name}'
		const translation = translate('core', text, { name: '<img src=x onerror=alert(1)//>' }, undefined, { sanitize: false, escape: false })
		expect(translation).toBe('Hallo <img src=x onerror=alert(1)//>')
	})

	it('with number as third parameter', () => {
		const text = 'Number: %n'
		const translation = translate('core', text, 4)
		expect(translation).toBe('Number: 4')
	})

	// DOMPurify only works with real DOM
	it.skipIf(typeof globalThis.document === 'undefined')('with placeholder XSS sanitizing', () => {
		const text = 'Hello {name}'
		const translation = translate('core', text, { name: '<img src=x onerror=alert(1)//>' }, undefined, { escape: false })
		expect(translation).toBe('Hallo <img src="x">')
	})

	it.skipIf(typeof globalThis.document === 'undefined')('with options as forth parameter', () => {
		const text = 'Hello {name}'
		const translation = translate('core', text, { name: '<img src=x onerror=alert(1)//>' }, { escape: false })
		expect(translation).toBe('Hallo <img src="x">')
	})

	it('singular', () => {
		const text = 'Hello world!'
		const translation = translate('core', text)
		expect(translation).toBe('Hallo Welt!')
	})

	it('singular with variable', () => {
		const text = 'Hello {name}'
		const translation = translate('core', text, { name: 'J. Doe' })
		expect(translation).toBe('Hallo J. Doe')
	})

	it('singular with missing variable', () => {
		const text = 'Hello {name}'
		// @ts-expect-error We test the fault tolerance when passing invalid options
		const translation = translate('core', text, {})
		expect(translation).toBe('Hallo {name}')
	})

	it('singular with invalid variable', () => {
		const text = 'Hello {name}'
		// We need to disable ts here as users might use it from JS were no type checking is available
		// eslint-disable-next-line @typescript-eslint/ban-ts-comment
		// @ts-ignore
		const translation = translate('core', text, { name: true }) // invalid as only `string` or `number` are allowed
		expect(translation).toBe('Hallo {name}')
	})

	it('singular with missing translation', () => {
		const text = 'Good bye!'
		const translation = translate('core', text)
		expect(translation).toBe('Good bye!')
	})

	it('singular with missing application', () => {
		const text = 'Good bye!'
		const translation = translate('unavailable', text)
		expect(translation).toBe('Good bye!')
	})

	it('singular with plural translation', () => {
		const text = '_download %n file_::_download %n files_'
		const translation = translate('core', text)
		expect(translation).toBe('Lade %n Datei herunter')
	})

	it('plural', () => {
		const text = ['download %n file', 'download %n files'] as const

		expect(translatePlural('core', ...text, 1)).toBe('Lade 1 Datei herunter')

		expect(translatePlural('core', ...text, 2)).toBe('Lade 2 Dateien herunter')
	})

	it('plural with missing translation', () => {
		const text = ['%n translation does not exist', '%n translations do not exist'] as const

		expect(translatePlural('core', ...text, 1)).toBe('1 translation does not exist')
		expect(translatePlural('core', ...text, 2)).toBe('2 translations do not exist')
	})

	it('plural with variable', () => {
		const text = ['download %n file from {url}', 'download %n files from {url}'] as const

		expect(translatePlural('core', ...text, 1, { url: 'nextcloud.com' })).toBe('Lade 1 Datei von nextcloud.com herunter')
		expect(translatePlural('core', ...text, 2, { url: 'nextcloud.com' })).toBe('Lade 2 Dateien von nextcloud.com herunter')
	})

	it('plural with missing variable', () => {
		const text = ['download %n file from {url}', 'download %n files from {url}'] as const

		expect(translatePlural('core', ...text, 1)).toBe('Lade 1 Datei von {url} herunter')
		expect(translatePlural('core', ...text, 2)).toBe('Lade 2 Dateien von {url} herunter')
	})

	it('does not replace the number placeholder if no number is given', () => {
		expect(translate('core', 'Use %n as the placeholder of {name}', { name: 'the number' }))
			.toBe('Use %n as the placeholder of the number')
	})

	it('ignores null as placeholders', () => {
		// @ts-expect-error null is not allowed by the types but used by legacy code
		expect(translate('core', 'Hello {name}', null)).toBe('Hallo {name}')
	})

	it.each(['constructor', 'toString', 'hasOwnProperty', '__proto__'])('does not resolve the message "%s" to object members', (text) => {
		expect(translate('core', text)).toBe(text)
		expect(translate('core', text, { name: 'value' } as never)).toBe(text)
		expect(translate('unknown-app', text)).toBe(text)
		expect(translatePlural('core', text, text, 2)).toBe(text)
	})

	it('does not translate the plural form a second time', () => {
		register('double', {
			'_%n file_::_%n files_': ['%n Datei', 'Open'],
			Open: 'Öffnen',
		})
		try {
			expect(translatePlural('double', '%n file', '%n files', 1)).toBe('1 Datei')
			expect(translatePlural('double', '%n file', '%n files', 2)).toBe('Open')
		} finally {
			unregister('double')
		}
	})

	it('has "t" alias for "translate"', () => {
		expect(t).toBe(translate)
	})

	it('has "n" alias for "translatePlural"', () => {
		expect(n).toBe(translatePlural)
	})
})

describe('register', () => {
	beforeEach(() => {
		setLocale('de_DE')
		globalThis._oc_l10n_registry_translations = {}
		globalThis._oc_l10n_registry_plural_functions = {}
	})

	it('with blank registry', () => {
		register('app', {
			Application: 'Anwendung',
			'_%n guest_::_%n guests_': ['%n Gast', '%n Gäste'],
		})
		expect(translate('app', 'Application')).toBe('Anwendung')
		expect(translatePlural('app', '%n guest', '%n guests', 1)).toBe('1 Gast')
		expect(translatePlural('app', '%n guest', '%n guests', 2)).toBe('2 Gäste')
	})

	it('extend registered translations', () => {
		globalThis._oc_l10n_registry_translations = {
			app: {
				Application: 'Anwendung',
			},
		}
		globalThis._oc_l10n_registry_plural_functions = {
			app: (t) => t === 1 ? 0 : 1,
		}
		register('app', {
			Translation: 'Übersetzung',
		})
		expect(translate('app', 'Application')).toBe('Anwendung')
		expect(translate('app', 'Translation')).toBe('Übersetzung')
	})

	it('extend with another new app', () => {
		globalThis._oc_l10n_registry_translations = {
			core: {
				'Hello world!': 'Hallo Welt!',
			},
		}
		globalThis._oc_l10n_registry_plural_functions = {
			core: (t) => t === 1 ? 0 : 1,
		}
		register('app', {
			Application: 'Anwendung',
		})
		expect(translate('core', 'Hello world!')).toBe('Hallo Welt!')
		expect(translate('app', 'Application')).toBe('Anwendung')
	})

	it('unregister', () => {
		globalThis._oc_l10n_registry_translations = {}
		globalThis._oc_l10n_registry_plural_functions = {}
		register('app', {
			Application: 'Anwendung',
		})
		unregister('app')
		expect(translate('app', 'Application')).toBe('Application')
	})
})

describe('getPlural', () => {
	beforeEach(() => {
		globalThis._oc_l10n_registry_translations = {}
		globalThis._oc_l10n_registry_plural_functions = {}
	})

	it('handles single form language like Japanese', () => {
		setLanguage('ja')
		expect(getPlural(0)).toBe(0)
		expect(getPlural(1)).toBe(0)
		expect(getPlural(2)).toBe(0)
	})

	it('handles single plural language like Amharic', () => {
		setLanguage('am')
		expect(getPlural(0)).toBe(0)
		expect(getPlural(1)).toBe(0)
		expect(getPlural(2)).toBe(1)
	})

	it('handles single plural language with plural zero like Afrikaans', () => {
		setLanguage('af')
		expect(getPlural(0)).toBe(1)
		expect(getPlural(1)).toBe(0)
		expect(getPlural(2)).toBe(1)
	})

	it.each(['ast', 'az', 'hy', 'ka', 'sc', 'ug'])('uses the plural form for %s', (language) => {
		expect(getPlural(0, language)).toBe(1)
		expect(getPlural(1, language)).toBe(0)
		expect(getPlural(2, language)).toBe(1)
	})

	it.each(['fa', 'tr', 'oc'])('uses the singular form for zero and one for %s', (language) => {
		expect(getPlural(0, language)).toBe(0)
		expect(getPlural(1, language)).toBe(0)
		expect(getPlural(2, language)).toBe(1)
	})

	it('can handle Czech and Slovak', () => {
		// Four forms: one, few (2, 3, 4), many (only fractions) and other
		setLanguage('cs')
		expect(getPlural(0)).toBe(3)
		expect(getPlural(1)).toBe(0)
		expect(getPlural(2)).toBe(1)
		expect(getPlural(3)).toBe(1)
		expect(getPlural(4)).toBe(1)
		expect(getPlural(5)).toBe(3)
		expect(getPlural(1.5)).toBe(2)
		expect(getPlural(5, 'sk')).toBe(3)
	})

	it('can handle Gaeilge (Irish)', () => {
		// Five forms: one, two, few (3 - 6), many (7 - 10) and other
		setLanguage('ga')
		expect(getPlural(0)).toBe(2)
		expect(getPlural(1)).toBe(0)
		expect(getPlural(2)).toBe(1)
		expect(getPlural(3)).toBe(2)
		expect(getPlural(7)).toBe(3)
		expect(getPlural(11)).toBe(4)
	})

	// Three forms: one, many (only for millions) and other
	it.each(['fr', 'pt', 'pt-BR', 'pt-PT'])('can handle romance languages with singular zero like %s', (language) => {
		setLanguage(language)
		expect(getPlural(0)).toBe(0)
		expect(getPlural(1)).toBe(0)
		expect(getPlural(2)).toBe(2)
		expect(getPlural(1000000)).toBe(1)
	})

	it.each(['es', 'es-MX', 'it'])('can handle romance languages with plural zero like %s', (language) => {
		setLanguage(language)
		expect(getPlural(0)).toBe(2)
		expect(getPlural(1)).toBe(0)
		expect(getPlural(2)).toBe(2)
		expect(getPlural(1000000)).toBe(1)
	})

	it('can handle Lithuanian', () => {
		expect(getPlural(0, 'lt-LT')).toBe(3)
		expect(getPlural(1, 'lt-LT')).toBe(0)
		expect(getPlural(2, 'lt-LT')).toBe(1)
		expect(getPlural(11, 'lt-LT')).toBe(3)
		expect(getPlural(21, 'lt-LT')).toBe(0)
	})

	it('can handle Latvian', () => {
		expect(getPlural(0, 'lv')).toBe(2)
		expect(getPlural(1, 'lv')).toBe(0)
		expect(getPlural(5, 'lv')).toBe(1)
		expect(getPlural(11, 'lv')).toBe(1)
		expect(getPlural(21, 'lv')).toBe(0)
	})

	it('can handle Macedonian', () => {
		expect(getPlural(1, 'mk')).toBe(0)
		expect(getPlural(11, 'mk')).toBe(1)
		expect(getPlural(21, 'mk')).toBe(0)
	})

	it('can handle Icelandic', () => {
		expect(getPlural(1, 'is')).toBe(0)
		expect(getPlural(11, 'is')).toBe(1)
		expect(getPlural(21, 'is')).toBe(0)
	})

	it('can handle Hebrew', () => {
		expect(getPlural(1, 'he')).toBe(0)
		expect(getPlural(2, 'he')).toBe(1)
		expect(getPlural(3, 'he')).toBe(2)
	})

	it('can handle Welsh', () => {
		expect(getPlural(1, 'cy-GB')).toBe(0)
		expect(getPlural(2, 'cy-GB')).toBe(1)
		expect(getPlural(3, 'cy-GB')).toBe(2)
		expect(getPlural(8, 'cy-GB')).toBe(3)
		expect(getPlural(11, 'cy-GB')).toBe(3)
	})

	// The numbers using the same plural form, in the order of the plural forms as defined by the translation files
	it.each<[string, number[][]]>([
		['ar', [[0], [1], [2], [3, 4, 5, 7, 8, 9], [11, 12, 13, 14, 19, 20], [100, 101, 102, 1000000, 0.5, 1.5]]],
		['be', [[1, 21, 71, 91, 101], [2, 3, 4, 22, 72, 73], [0, 5, 7, 8, 9, 10], [0.5, 1.5]]],
		['br', [[1, 21, 101], [2, 22, 102], [3, 4, 9, 103], [1000000], [0, 5, 7, 8, 10, 11]]],
		['bs', [[1, 21, 71, 91, 101], [2, 3, 4, 22, 72, 73], [0, 5, 7, 8, 9, 10]]],
		['cs', [[1], [2, 3, 4], [0.5, 1.5, 2.5], [0, 5, 7, 8, 9, 10]]],
		['cy-GB', [[1], [2], [0, 3, 4, 5, 7, 9], [8, 11]]],
		['es', [[1], [1000000], [0, 2, 3, 4, 5, 7]]],
		['fr', [[0, 1], [1000000], [2, 3, 4, 5, 7, 8]]],
		['ga', [[1], [2], [0, 3, 4, 5, 0.5, 1.5], [7, 8, 9, 10], [11, 12, 13, 14, 19, 20]]],
		['gd', [[1, 11], [2, 12], [3, 4, 5, 7, 8, 9], [0, 20, 21, 22, 25, 71]]],
		['he', [[1], [2], [0, 3, 4, 5, 7, 8]]],
		['hr', [[1, 21, 71, 91, 101], [2, 3, 4, 22, 72, 73], [0, 5, 7, 8, 9, 10]]],
		['hsb', [[1, 101], [2, 102], [3, 4, 103], [0, 5, 7, 8, 9, 10]]],
		['is', [[1, 21, 71, 91, 101], [0, 2, 3, 4, 5, 7]]],
		['it', [[1], [1000000], [0, 2, 3, 4, 5, 7]]],
		['lt-LT', [[1, 21, 71, 91, 101], [2, 3, 4, 5, 7, 8], [0.5, 1.5], [0, 10, 11, 12, 13, 14]]],
		['lv', [[1, 21, 71, 91, 101], [2, 3, 4, 5, 7, 8], [0]]],
		['mk', [[1, 21, 71, 91, 101], [0, 2, 3, 4, 5, 7]]],
		['pl', [[1], [2, 3, 4, 22, 72, 73], [0, 5, 7, 8, 9, 10], [1.5]]],
		['pt-BR', [[0, 1], [1000000], [2, 3, 4, 5, 7, 8]]],
		['pt-PT', [[0, 1], [1000000], [2, 3, 4, 5, 7, 8]]],
		['ro', [[1], [0, 2, 3, 4, 5, 7], [20, 21, 22, 25, 71, 72]]],
		['ru', [[1, 21, 71, 91, 101], [2, 3, 4, 22, 72, 73], [0, 5, 7, 8, 9, 10], [0.5, 1.5]]],
		['sk', [[1], [2, 3, 4], [0.5, 1.5, 2.5], [0, 5, 7, 8, 9, 10]]],
		['sl', [[1, 101], [2, 102], [3, 4, 103], [0, 5, 7, 8, 9, 10]]],
		['sr', [[1, 21, 71, 91, 101], [2, 3, 4, 22, 72, 73], [0, 5, 7, 8, 9, 10]]],
		['uk', [[1, 21, 71, 91, 101], [2, 3, 4, 22, 72, 73], [0, 5, 7, 8, 9, 10], [0.5, 1.5, 2.5]]],
		['mt', [[1], [0, 2, 10], [11, 19], [20, 100]]],
	])('selects the same plural forms as the translation files for %s', (language, forms) => {
		for (const [form, numbers] of forms.entries()) {
			for (const number of numbers) {
				expect(`${number}: ${getPlural(number, language)}`).toBe(`${number}: ${form}`)
			}
		}
	})

	it('can handle language designators with regions', () => {
		setLanguage('be-BY')
		// default for unknown is 0 for all input so we can assume it works if we get 1
		expect(getPlural(0)).toBe(2)
	})

	it('can handle language designators in POSIX notation', () => {
		expect(getPlural(1, 'de_DE')).toBe(0)
		expect(getPlural(5, 'de_DE')).toBe(1)
		// ensure it behaves the same as the canonical notation
		expect(getPlural(0, 'pt_BR')).toBe(getPlural(0, 'pt-BR'))
		expect(getPlural(2, 'pt_BR')).toBe(getPlural(2, 'pt-BR'))
		expect(getPlural(2, 'pt_BR')).not.toBe(0)
	})

	it('can handle language designators with a modifier', () => {
		expect(getPlural(1, 'sr@latin')).toBe(0)
		expect(getPlural(2, 'sr@latin')).toBe(1)
		expect(getPlural(5, 'sr@latin')).toBe(2)
	})

	it('can handle language designators with script and region', () => {
		expect(getPlural(1, 'sr-Latn-RS')).toBe(0)
		expect(getPlural(5, 'sr-Latn-RS')).toBe(2)
	})

	it('has a fallback', () => {
		setLanguage('xxx')
		expect(getPlural(0)).toBe<number>(0)
		expect(getPlural(1)).toBe<number>(0)
	})

	it('supports manual language option', () => {
		expect(getPlural(2, 'ja')).toBe<number>(0)
		expect(getPlural(2, 'am')).toBe<number>(1)
	})
})

describe('translatePlural with missing plural forms', () => {
	beforeEach(() => {
		globalThis._oc_l10n_registry_translations = {}
		globalThis._oc_l10n_registry_plural_functions = {}
	})

	it('falls back to the original strings for Latvian (3 forms) when the plural form is missing', () => {
		setLanguage('lv')
		// The app is not translated into the user language, so the server serves
		// the app translations of another language with only two plural forms.
		// Its texts differ from the originals, so the fallback to the originals is
		// told apart from using the last available form
		register('files', {
			'_%n file_::_%n files_': ['%n Datei', '%n Dateien'],
		})
		// Latvian uses a third form for zero,
		// which is not available in the registered translations
		expect(getPlural(0, 'lv')).toBe(2)
		expect(translatePlural('files', '%n file', '%n files', 0)).toBe('0 files')
	})

	it('falls back to the original strings for Arabic (6 forms) when the plural form is missing', () => {
		setLanguage('ar')
		register('files', {
			'_%n file_::_%n files_': ['%n Datei', '%n Dateien'],
		})
		// Arabic uses the 4th form for 5 and the 6th form for 100,
		// neither is available in the registered translations
		expect(getPlural(5, 'ar')).toBe(3)
		expect(getPlural(100, 'ar')).toBe(5)
		expect(translatePlural('files', '%n file', '%n files', 5)).toBe('5 files')
		expect(translatePlural('files', '%n file', '%n files', 100)).toBe('100 files')
	})

	it('falls back to the original strings for Slovenian (4 forms) when the plural form is missing', () => {
		setLanguage('sl')
		register('files', {
			'_%n file_::_%n files_': ['%n Datei', '%n Dateien'],
		})
		// Slovenian uses the 3rd form for 3 and 4 and the 4th (last) form for 5,
		// none of which is available in the registered translations
		expect(getPlural(3, 'sl')).toBe(2)
		expect(getPlural(5, 'sl')).toBe(3)
		expect(translatePlural('files', '%n file', '%n files', 3)).toBe('3 files')
		expect(translatePlural('files', '%n file', '%n files', 5)).toBe('5 files')
	})

	it('keeps using the correct form for translated apps with all plural forms', () => {
		setLanguage('lv')
		register('files', {
			'_%n file_::_%n files_': ['%n form-zero', '%n form-one', '%n form-two'],
		})
		expect(getPlural(1, 'lv')).toBe(0)
		expect(getPlural(5, 'lv')).toBe(1)
		expect(getPlural(0, 'lv')).toBe(2)
		expect(translatePlural('files', '%n file', '%n files', 1)).toBe('1 form-zero')
		expect(translatePlural('files', '%n file', '%n files', 5)).toBe('5 form-one')
		expect(translatePlural('files', '%n file', '%n files', 0)).toBe('0 form-two')
	})

	it('falls back to the original strings for a single registered form', () => {
		setLanguage('lv')
		register('files', {
			'_%n file_::_%n files_': ['%n single form'],
		})
		// The single form is used for the index it covers
		expect(translatePlural('files', '%n file', '%n files', 1)).toBe('1 single form')
		// For indices it does not cover, the English default applies
		expect(translatePlural('files', '%n file', '%n files', 5)).toBe('5 files')
	})

	it('falls back to the original strings if no form is available', () => {
		setLanguage('lv')
		register('files', {
			'_%n file_::_%n files_': [],
		})
		expect(translatePlural('files', '%n file', '%n files', 5)).toBe('5 files')
		expect(translatePlural('files', '%n file', '%n files', 1)).toBe('1 file')
	})

	it('falls back to the original strings if the selected form is empty (in range)', () => {
		setLanguage('lv')
		// A partially translated bundle: the second form is untranslated,
		// gettext leaves missing plural forms as empty strings
		register('files', {
			'_%n file_::_%n files_': ['%n form-zero', '', '%n form-two'],
		})
		expect(getPlural(5, 'lv')).toBe(1)
		expect(translatePlural('files', '%n file', '%n files', 5)).toBe('5 files')
		// The non-empty forms are still used for their indices
		expect(translatePlural('files', '%n file', '%n files', 1)).toBe('1 form-zero')
		expect(translatePlural('files', '%n file', '%n files', 0)).toBe('0 form-two')
	})

	it('falls back to the original strings if the last form is empty', () => {
		setLanguage('lv')
		register('files', {
			'_%n file_::_%n files_': ['%n datne', '%n datnes', ''],
		})
		expect(getPlural(0, 'lv')).toBe(2)
		expect(translatePlural('files', '%n file', '%n files', 0)).toBe('0 files')
	})
})
