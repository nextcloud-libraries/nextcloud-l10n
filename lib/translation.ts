/*!
 * SPDX-FileCopyrightText: 2019 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { AppTranslations, Translations } from './registry.ts'

import { generateFilePath } from '@nextcloud/router'
import DOMPurify from 'dompurify'
import escapeHTML from 'escape-html'
import { getLanguage } from './locale.ts'
import {
	getAppTranslations,
	hasAppTranslations,
	registerAppTranslations,
	unregisterAppTranslations,
} from './registry.ts'

interface TranslationOptions {
	/** enable/disable auto escape of placeholders (by default enabled) */
	escape?: boolean
	/** enable/disable sanitization (by default enabled) */
	sanitize?: boolean

	/**
	 * This is only intended for internal usage.
	 *
	 */
	bundle?: AppTranslations
}

interface TranslationVariableReplacementObject<T> {
	/** The value to use for the replacement */
	value: T
	/** Overwrite the `escape` option just for this replacement */
	escape: boolean
}

/**
 * Extracts variables from a translation key
 */
type ExtractedVariables<T extends string> = T extends `${string}{${infer Variable}}${infer Rest}`
	? Variable | ExtractedVariables<Rest>
	: never

export type TranslationVariable = string | number | TranslationVariableReplacementObject<string | number>

type TranslationVariables<K extends string> = Record<ExtractedVariables<K>, TranslationVariable>

export function translate<T extends string>(app: string, text: T, placeholders?: TranslationVariables<T>, options?: TranslationOptions): string
export function translate<T extends string>(app: string, text: T, number?: number, options?: TranslationOptions): string
/**
 * @inheritdoc
 * @deprecated This overload is deprecated either use placeholders or a number but not both
 */
export function translate<T extends string>(app: string, text: T, placeholders?: TranslationVariables<T>, number?: number, options?: TranslationOptions): string

/**
 * Translate a string
 *
 * @param app - The id of the app for which to translate the string
 * @param text - The string to translate
 * @param placeholdersOrNumber - Map of placeholder key to value or a number replacing `%n`
 * @param optionsOrNumber - The translation options or a number to replace `%n` with
 * @param options - Options object
 * @param options.escape - Enable/disable auto escape of placeholders (by default enabled)
 * @param options.sanitize - Enable/disable sanitization (by default enabled) [WARNING: This only work in DOM environment!]
 */
export function translate<T extends string>(
	app: string,
	text: T,
	placeholdersOrNumber?: TranslationVariables<T> | number,
	optionsOrNumber?: number | TranslationOptions,
	options?: TranslationOptions,
): string {
	const vars = typeof placeholdersOrNumber === 'object' && placeholdersOrNumber !== null ? placeholdersOrNumber : undefined
	const number = typeof optionsOrNumber === 'number' ? optionsOrNumber : (typeof placeholdersOrNumber === 'number' ? placeholdersOrNumber : undefined)
	const allOptions = typeof options === 'object'
		? options
		: (
				typeof optionsOrNumber === 'object'
					? optionsOrNumber
					: undefined
			)

	const bundle = options?.bundle ?? getAppTranslations(app)
	const translation = getTranslation(bundle, text)
	return formatTranslation(
		(Array.isArray(translation) ? translation[0] : translation) || text,
		vars,
		number,
		allOptions,
	)
}

/**
 * Get the translation of a message from a translation bundle.
 *
 * @param bundle - The translation bundle
 * @param message - The message (id) to get the translation of
 */
function getTranslation(bundle: AppTranslations, message: string): string | string[] | undefined {
	// Only use own properties, otherwise messages like "constructor" would resolve to members of the object prototype
	return Object.hasOwn(bundle.translations, message)
		? bundle.translations[message]
		: undefined
}

/**
 * Format a translated text - replace the placeholders and sanitize the result.
 *
 * @param text - The already translated text
 * @param vars - Map of placeholder key to value
 * @param number - The number to replace `%n` with
 * @param options - The translation options
 */
function formatTranslation(
	text: string,
	vars?: Record<string, TranslationVariable>,
	number?: number,
	options?: TranslationOptions,
): string {
	const { escape = true, sanitize = true } = options ?? {}

	const optSanitize = sanitize ? _sanitizeDom : _identity
	const optEscape = escape ? escapeHTML : _identity

	if (vars === undefined && number === undefined) {
		return optSanitize(text)
	}

	// Only replace the number placeholder if there is a number
	const textWithNumber = number === undefined
		? text
		: text.replace(/%n/g, '' + number)

	return optSanitize(textWithNumber.replace(/{([^{}]*)}/g, (match, key: string) => {
		if (vars === undefined || !(key in vars)) {
			return optEscape(match)
		}

		const replacement = vars[key]
		if (_isValidReplacement(replacement)) {
			return optEscape(String(replacement))
		} else if (typeof replacement === 'object' && _isValidReplacement(replacement.value)) {
			// Replacement is an object so indiviual escape handling
			return replacement.escape !== false
				? escapeHTML(String(replacement.value))
				: String(replacement.value)
		} else {
			/* This should not happen,
			 * but the variables are used defined so not allowed types could still be given,
			 * in this case ignore the replacement and use the placeholder
			 */
			return optEscape(match)
		}
	}))
}

/**
 * The identity function
 *
 * @param value - The value
 * @return The value
 */
function _identity<T>(value: T): T {
	return value
}

/**
 * Sanitize a string by removing unsafe HTML characters when used in a DOM context.
 *
 * @param value - The string to sanitize
 * @return The sanitized string
 */
function _sanitizeDom(value: string): string {
	return value.includes('<') && DOMPurify.sanitize
		? DOMPurify.sanitize(value)
		: value
}

/**
 * Check if a value is a valid replacement for a placeholder.
 *
 * @param value - The value to check
 */
function _isValidReplacement(value: unknown): value is string | number {
	return typeof value === 'string' || typeof value === 'number'
}

/**
 * Translate a string containing an object which possibly requires a plural form
 *
 * The plural form is selected by the plural rule of the current language.
 * If no translation is available, or the selected plural form is missing or
 * empty, the singular text is used for `number === 1` and the plural text otherwise.
 *
 * @param app - The id of the app for which to translate the string
 * @param textSingular - The string to translate for exactly one object
 * @param textPlural - The string to translate for n objects
 * @param number - Number to determine whether to use singular or plural
 * @param vars - Mapping of placeholder key to value
 * @param options - Options object
 */
export function translatePlural<T extends string, K extends string>(
	app: string,
	textSingular: T,
	textPlural: K,
	number: number,
	vars?: TranslationVariables<T> & TranslationVariables<K>,
	options?: TranslationOptions,
): string {
	const identifier = '_' + textSingular + '_::_' + textPlural + '_'
	const bundle = options?.bundle ?? getAppTranslations(app)
	const value = getTranslation(bundle, identifier)

	if (typeof value !== 'undefined') {
		const translation = value
		if (Array.isArray(translation)) {
			// The app translations can be in another language than the current one
			// (if the app is not translated into it) with fewer plural forms.
			// gettext leaves untranslated plural forms as empty strings.
			const plural = bundle.pluralFunction(number)
			const form = translation[plural]
			if (form) {
				// The form is already translated, so it must not be looked up again
				return formatTranslation(form, vars, number, options)
			}
		}
	}

	// vars type is casted to allow extra keys without runtime filtering (they are harmless), and without allowing wrong keys in translate
	if (number === 1) {
		return translate(app, textSingular, vars as TranslationVariables<T>, number, options)
	} else {
		return translate(app, textPlural, vars as TranslationVariables<K>, number, options)
	}
}

/**
 * Currently pending requests for translation bundles by their URL.
 */
const pendingRequests = new Map<string, Promise<void>>()

/**
 * Load an app's translation bundle if not loaded already.
 *
 * @param appName - Name of the app to load
 */
export async function loadTranslations(appName: string): Promise<AppTranslations>
/**
 * Load an app's translation bundle if not loaded already.
 *
 * @param appName - Name of the app to load
 * @param callback - Callback to be called when the translations are loaded
 * @deprecated Use the returned promise instead
 */
export async function loadTranslations(appName: string, callback: (...args: []) => unknown): Promise<AppTranslations>
/**
 * Load an app's translation bundle if not loaded already.
 *
 * @param appName - Name of the app to load
 * @param callback - Callback to be called when the translations are loaded (deprecated)
 */
export async function loadTranslations(appName: string, callback?: (bundle: AppTranslations) => void): Promise<AppTranslations> {
	if (!hasAppTranslations(appName) && getLanguage() !== 'en') {
		// The translation files use the POSIX notation - e.g. the language `de-DE` is stored as `de_DE.json`
		const url = generateFilePath(appName, 'l10n', getLanguage().replaceAll('-', '_') + '.json')

		// Ensure the same bundle is only requested once also if it is requested multiple times in parallel
		let request = pendingRequests.get(url)
		if (request === undefined) {
			request = fetchTranslations(appName, url)
				.finally(() => pendingRequests.delete(url))
			pendingRequests.set(url, request)
		}
		await request
	}

	const bundle = getAppTranslations(appName)
	callback?.(bundle)
	return bundle
}

/**
 * Fetch and register the translation bundle of an app.
 *
 * @param appName - Name of the app to load
 * @param url - The URL of the translation bundle
 */
async function fetchTranslations(appName: string, url: string): Promise<void> {
	let response: Response
	try {
		response = await fetch(url)
	} catch (error) {
		throw new Error('Network error', { cause: error })
	}

	if (!response.ok) {
		// The status text is optional - e.g. it is always empty for HTTP/2 or newer
		throw new Error(response.statusText || `HTTP error ${response.status}`)
	}

	let bundle: { translations?: unknown } | null = null
	try {
		bundle = await response.json()
	} catch {
		// error is probably a SyntaxError due to invalid response text, this is handled below
	}

	if (typeof bundle?.translations !== 'object' || bundle.translations === null) {
		throw new Error('Invalid content of translation bundle')
	}
	register(appName, bundle.translations as Translations)
}

/**
 * Register an app's translation bundle.
 *
 * @param appName name of the app
 * @param bundle translation bundle
 */
export function register(appName: string, bundle: Translations) {
	registerAppTranslations(appName, bundle, getPlural)
}

/**
 * Unregister all translations of an app
 *
 * @param appName name of the app
 * @since 2.1.0
 */
export function unregister(appName: string) {
	return unregisterAppTranslations(appName)
}

/**
 * Get array index of translations for a plural form
 *
 * @param number - The number of elements
 * @param language - The language to use (or autodetect if not set)
 * @return 0 for the singular form(, 1 for the first plural form, ...)
 */
export function getPlural(number: number, language = getLanguage()) {
	// Also support the POSIX notation like `de_DE` which is used by gettext
	language = language.replaceAll('_', '-')

	if (language === 'pt-BR') {
		// temporary set a locale for brazilian
		language = 'xbr'
	}

	// Only the language is relevant, so strip the region, script or modifier - like for `de-DE` or `sr@latin`
	language = language.split(/[-@]/, 1)[0]!

	/*
	 * The plural rules have to match the `Plural-Forms` of the translation files,
	 * as those define the order of the translated plural forms.
	 * For all languages translated on Transifex these are the rules used by Transifex,
	 * the rules of the remaining languages are derived from code of the Zend Framework (2010-09-25),
	 * which is subject to the new BSD license (http://framework.zend.com/license/new-bsd).
	 * Copyright (c) 2005-2010 Zend Technologies USA Inc. (http://www.zend.com)
	 */
	switch (language) {
		// nplurals=1; plural=0;
		case 'bo':
		case 'dz':
		case 'id':
		case 'ig':
		case 'ja':
		case 'jv':
		case 'km':
		case 'ko':
		case 'lo':
		case 'ms':
		case 'my':
		case 'th':
		case 'uz':
		case 'vi':
		case 'zh':
			return 0

		// nplurals=2; plural=(n != 1);
		case 'af':
		case 'an':
		case 'ast':
		case 'az':
		case 'bn':
		case 'bg':
		case 'ca':
		case 'da':
		case 'de':
		case 'el':
		case 'en':
		case 'eo':
		case 'et':
		case 'eu':
		case 'fi':
		case 'fo':
		case 'fur':
		case 'fy':
		case 'gl':
		case 'gu':
		case 'ha':
		case 'hi':
		case 'hu':
		case 'hy':
		case 'ia':
		case 'ka':
		case 'kab':
		case 'ku':
		case 'la':
		case 'lb':
		case 'ml':
		case 'mn':
		case 'mr':
		case 'nah':
		case 'nb':
		case 'ne':
		case 'nl':
		case 'nn':
		case 'no':
		case 'om':
		case 'or':
		case 'pa':
		case 'pap':
		case 'ps':
		case 'sc':
		case 'si':
		case 'so':
		case 'sq':
		case 'sv':
		case 'sw':
		case 'ta':
		case 'te':
		case 'tk':
		case 'ug':
		case 'ur':
		case 'zu':
			return number === 1 ? 0 : 1

		// nplurals=2; plural=(n > 1);
		case 'am':
		case 'bh':
		case 'fa':
		case 'fil':
		case 'gun':
		case 'kn':
		case 'ln':
		case 'mg':
		case 'nso':
		case 'oc':
		case 'ti':
		case 'tr':
		case 'wa':
			return number > 1 ? 1 : 0

		// nplurals=3; plural=(n == 0 || n == 1) ? 0 : n != 0 && n % 1000000 == 0 ? 1 : 2;
		case 'fr':
		case 'pt':
		case 'xbr':
			return number === 0 || number === 1
				? 0
				: number % 1000000 === 0
					? 1
					: 2

		// nplurals=3; plural=n == 1 ? 0 : n != 0 && n % 1000000 == 0 ? 1 : 2;
		case 'es':
		case 'it':
			return number === 1
				? 0
				: number !== 0 && number % 1000000 === 0
					? 1
					: 2

		// nplurals=3; plural=(n%10==1 && n%100!=11 ? 0 : n%10>=2 && n%10<=4 && (n%100<10 || n%100>=20) ? 1 : 2);
		case 'bs':
		case 'hr':
		case 'sh':
		case 'sr':
			return number % 10 === 1 && number % 100 !== 11
				? 0
				: number % 10 >= 2
					&& number % 10 <= 4
					&& (number % 100 < 10 || number % 100 >= 20)
					? 1
					: 2

		// nplurals=4; plural=(n%10==1 && n%100!=11 ? 0 : n%10>=2 && n%10<=4 && (n%100<12 || n%100>14) ? 1 : n%10==0 || (n%10>=5 && n%10<=9) || (n%100>=11 && n%100<=14)? 2 : 3);
		case 'be':
		case 'ru':
			return number % 10 === 1 && number % 100 !== 11
				? 0
				: number % 10 >= 2
					&& number % 10 <= 4
					&& (number % 100 < 12 || number % 100 > 14)
					? 1
					: number % 10 === 0
						|| (number % 10 >= 5 && number % 10 <= 9)
						|| (number % 100 >= 11 && number % 100 <= 14)
						? 2
						: 3

		// Same as Russian, but only for integers - all other numbers use the 4th form
		case 'uk':
			return number % 1 !== 0
				? 3
				: number % 10 === 1 && number % 100 !== 11
					? 0
					: number % 10 >= 2
						&& number % 10 <= 4
						&& (number % 100 < 12 || number % 100 > 14)
						? 1
						: 2

		// nplurals=4; plural=(n == 1 && n % 1 == 0) ? 0 : (n >= 2 && n <= 4 && n % 1 == 0) ? 1: (n % 1 != 0 ) ? 2 : 3;
		case 'cs':
		case 'sk':
			return number === 1
				? 0
				: number >= 2 && number <= 4 && number % 1 === 0
					? 1
					: number % 1 !== 0
						? 2
						: 3

		// nplurals=5; plural=(n==1 ? 0 : n==2 ? 1 : n<7 ? 2 : n<11 ? 3 : 4);
		case 'ga':
			return number === 1
				? 0
				: number === 2
					? 1
					: number < 7
						? 2
						: number < 11
							? 3
							: 4

		// nplurals=4; plural=(n==1 || n==11) ? 0 : (n==2 || n==12) ? 1 : (n > 2 && n < 20) ? 2 : 3;
		case 'gd':
			return number === 1 || number === 11
				? 0
				: number === 2 || number === 12
					? 1
					: number > 2 && number < 20
						? 2
						: 3

		// nplurals=3; plural=(n == 1 && n % 1 == 0) ? 0 : (n == 2 && n % 1 == 0) ? 1: 2;
		case 'he':
			return number === 1 ? 0 : number === 2 ? 1 : 2

		// nplurals=2; plural=(n % 10 != 1 || n % 100 == 11);
		case 'is':
			return number % 10 !== 1 || number % 100 === 11 ? 1 : 0

		// nplurals=4; plural=(n % 10 == 1 && (n % 100 > 19 || n % 100 < 11) ? 0 : (n % 10 >= 2 && n % 10 <=9) && (n % 100 > 19 || n % 100 < 11) ? 1 : n % 1 != 0 ? 2: 3);
		case 'lt':
			return number % 10 === 1 && (number % 100 > 19 || number % 100 < 11)
				? 0
				: number % 10 >= 2 && number % 10 <= 9 && (number % 100 > 19 || number % 100 < 11)
					? 1
					: number % 1 !== 0
						? 2
						: 3

		// nplurals=4; plural=(n%100==1 ? 0 : n%100==2 ? 1 : n%100==3 || n%100==4 ? 2 : 3);
		case 'hsb':
		case 'sl':
			return number % 100 === 1
				? 0
				: number % 100 === 2
					? 1
					: number % 100 === 3 || number % 100 === 4
						? 2
						: 3

		// nplurals=2; plural=(n % 10 == 1 && n % 100 != 11) ? 0 : 1;
		case 'mk':
			return number % 10 === 1 && number % 100 !== 11 ? 0 : 1

		case 'mt':
			return number === 1
				? 0
				: number === 0 || (number % 100 > 1 && number % 100 < 11)
					? 1
					: number % 100 > 10 && number % 100 < 20
						? 2
						: 3

		// nplurals=3; plural=(n%10==1 && n%100!=11 ? 0 : n != 0 ? 1 : 2);
		case 'lv':
			return number % 10 === 1 && number % 100 !== 11
				? 0
				: number !== 0
					? 1
					: 2

		// nplurals=4; plural=(n==1 ? 0 : (n%10>=2 && n%10<=4) && (n%100<12 || n%100>14) ? 1 : n!=1 && (n%10>=0 && n%10<=1) || (n%10>=5 && n%10<=9) || (n%100>=12 && n%100<=14) ? 2 : 3);
		case 'pl':
			return number === 1
				? 0
				: number % 10 >= 2
					&& number % 10 <= 4
					&& (number % 100 < 12 || number % 100 > 14)
					? 1
					: (number % 10 >= 0 && number % 10 <= 1)
						|| (number % 10 >= 5 && number % 10 <= 9)
						|| (number % 100 >= 12 && number % 100 <= 14)
							? 2
							: 3

		// nplurals=4; plural=(n==1) ? 0 : (n==2) ? 1 : (n != 8 && n != 11) ? 2 : 3;
		case 'cy':
			return number === 1
				? 0
				: number === 2
					? 1
					: number !== 8 && number !== 11
						? 2
						: 3

		// nplurals=3; plural=(n==1?0:(((n%100>19)||((n%100==0)&&(n!=0)))?2:1));
		case 'ro':
			return number === 1
				? 0
				: number % 100 > 19 || (number % 100 === 0 && number !== 0)
					? 2
					: 1

		// nplurals=6; plural=n==0 ? 0 : n==1 ? 1 : n==2 ? 2 : n%100>=3 && n%100<=10 ? 3 : n%100>=11 && n%100<=99 ? 4 : 5;
		case 'ar':
			return number === 0
				? 0
				: number === 1
					? 1
					: number === 2
						? 2
						: number % 100 >= 3 && number % 100 <= 10
							? 3
							: number % 100 >= 11 && number % 100 <= 99
								? 4
								: 5

		// nplurals=5; see the Transifex rules for Breton
		case 'br':
			return number % 10 === 1 && number % 100 !== 11 && number % 100 !== 71 && number % 100 !== 91
				? 0
				: number % 10 === 2 && number % 100 !== 12 && number % 100 !== 72 && number % 100 !== 92
					? 1
					: (number % 10 === 3 || number % 10 === 4 || number % 10 === 9)
						&& (number % 100 < 10 || number % 100 > 19)
						&& (number % 100 < 70 || number % 100 > 79)
						&& (number % 100 < 90 || number % 100 > 99)
							? 2
							: number !== 0 && number % 1000000 === 0
								? 3
								: 4

		default:
			return 0
	}
}

// Export short-hand

export {
	translatePlural as n,
	translate as t,
}
