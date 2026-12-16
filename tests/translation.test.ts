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

	it('handles single form language like Azerbaijani', () => {
		setLanguage('az')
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

	it('can handle Czech and Slovak', () => {
		// Three forms, special cases for 1 and 2, 3, 4
		setLanguage('cs')
		expect(getPlural(0)).toBe(2)
		expect(getPlural(1)).toBe(0)
		expect(getPlural(2)).toBe(1)
		expect(getPlural(3)).toBe(1)
		expect(getPlural(4)).toBe(1)
		expect(getPlural(5)).toBe(2)
	})

	it('can handle Gaeilge (Irish)', () => {
		// Three forms, special cases for one and two
		setLanguage('ga')
		expect(getPlural(0)).toBe(2)
		expect(getPlural(1)).toBe(0)
		expect(getPlural(2)).toBe(1)
		expect(getPlural(3)).toBe(2)
	})

	// special because brazillian Portuguese use sigular for 0 and 1 wheras Portuguese use plural for 0
	it('can handle brazillian Portuguese', () => {
		// check Portuguese
		setLanguage('pt')
		expect(getPlural(0)).toBe(1)
		expect(getPlural(1)).toBe(0)
		expect(getPlural(2)).toBe(1)
		// check brazillian Portuguese
		setLanguage('pt-BR')
		expect(getPlural(0)).toBe(0)
		expect(getPlural(1)).toBe(0)
		expect(getPlural(2)).toBe(1) // ensure no fallback to `default`
	})

	it('can handle language designators with regions', () => {
		setLanguage('be-BY')
		// default for unknown is 0 for all input so we can assume it works if we get 1
		expect(getPlural(0)).toBe(2)
	})

	it('has a fallback', () => {
		setLanguage('xxx')
		expect(getPlural(0)).toBe<number>(0)
		expect(getPlural(1)).toBe<number>(0)
	})

	it('supports manual language option', () => {
		expect(getPlural(2, 'az')).toBe<number>(0)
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
		// Latvian uses a third form for numbers like 5 and 25,
		// which is not available in the registered translations
		expect(getPlural(5, 'lv')).toBe(2)
		expect(getPlural(25, 'lv')).toBe(2)
		expect(translatePlural('files', '%n file', '%n files', 5)).toBe('5 files')
		expect(translatePlural('files', '%n file', '%n files', 25)).toBe('25 files')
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
		expect(getPlural(0, 'lv')).toBe(0)
		expect(getPlural(1, 'lv')).toBe(1)
		expect(getPlural(5, 'lv')).toBe(2)
		expect(translatePlural('files', '%n file', '%n files', 0)).toBe('0 form-zero')
		expect(translatePlural('files', '%n file', '%n files', 1)).toBe('1 form-one')
		expect(translatePlural('files', '%n file', '%n files', 5)).toBe('5 form-two')
	})

	it('falls back to the original strings for a single registered form', () => {
		setLanguage('lv')
		register('files', {
			'_%n file_::_%n files_': ['%n single form'],
		})
		// The single form is used for the index it covers
		expect(translatePlural('files', '%n file', '%n files', 0)).toBe('0 single form')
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
		expect(getPlural(1, 'lv')).toBe(1)
		expect(translatePlural('files', '%n file', '%n files', 1)).toBe('1 file')
		// The non-empty forms are still used for their indices
		expect(translatePlural('files', '%n file', '%n files', 0)).toBe('0 form-zero')
		expect(translatePlural('files', '%n file', '%n files', 5)).toBe('5 form-two')
	})

	it('falls back to the original strings if the last form is empty', () => {
		setLanguage('lv')
		register('files', {
			'_%n file_::_%n files_': ['%n datne', '%n datnes', ''],
		})
		expect(getPlural(5, 'lv')).toBe(2)
		expect(translatePlural('files', '%n file', '%n files', 5)).toBe('5 files')
	})
})
