/*!
 * SPDX-FileCopyrightText: 2022 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { getCanonicalLocale } from './locale.ts'

export type WeekDay = 0 | 1 | 2 | 3 | 4 | 5 | 6

/**
 * Get the first day of the week
 *
 * @return The first day where 0 is Sunday, 1 is Monday etc.
 */
export function getFirstDay(): WeekDay {
	// Server rendered
	if (typeof globalThis.firstDay !== 'undefined') {
		return globalThis.firstDay as WeekDay
	}

	// Try to fallback to Intl
	// getWeekInfo is a Stage 3 proposal and not available in Firefox
	// Node.js and Samsung Internet only has accessor property weekInfo instead
	type WeekInfoDay = 1 | 2 | 3 | 4 | 5 | 6 | 7
	type WeekInfo = {
		firstDay: WeekInfoDay
		weekend: WeekInfoDay
		minimalDays: WeekInfoDay
	}
	const intl = new Intl.Locale(getCanonicalLocale())
	// @ts-expect-error These properties are not part of the standard
	const weekInfo: WeekInfo = intl.getWeekInfo?.() ?? intl.weekInfo
	if (weekInfo) {
		// Convert 1..7 to 0..6 format
		return weekInfo.firstDay % 7 as WeekDay
	}

	// Fallback to Monday
	return 1
}

/**
 * Get the list of day names from Intl - starting with Sunday.
 *
 * @param format - The format of the names
 */
function getIntlDayNames(format: 'long' | 'short' | 'narrow'): string[] {
	const formatter = new Intl.DateTimeFormat(getCanonicalLocale(), { weekday: format })
	// The 4th January 1970 was a Sunday
	return Array.from({ length: 7 }, (_, day) => formatter.format(new Date(1970, 0, 4 + day)))
}

/**
 * Get the list of month names from Intl.
 *
 * @param format - The format of the names
 */
function getIntlMonthNames(format: 'long' | 'short'): string[] {
	const formatter = new Intl.DateTimeFormat(getCanonicalLocale(), { month: format })
	return Array.from({ length: 12 }, (_, month) => formatter.format(new Date(1970, month)))
}

/**
 * Get a list of day names (full names)
 */
export function getDayNames(): string[] {
	// Server rendered
	if (typeof globalThis.dayNames !== 'undefined') {
		return globalThis.dayNames
	}

	// Fallback to Intl
	return getIntlDayNames('long')
}

/**
 * Get a list of day names (short names)
 */
export function getDayNamesShort(): string[] {
	// Server rendered
	if (typeof globalThis.dayNamesShort !== 'undefined') {
		return globalThis.dayNamesShort
	}

	// Fallback to Intl
	// Note: short is shorter than server's "short", but it's the closest we can get
	return getIntlDayNames('short')
}

/**
 * Get a list of day names (minified names)
 */
export function getDayNamesMin(): string[] {
	// Server rendered
	if (typeof globalThis.dayNamesMin !== 'undefined') {
		return globalThis.dayNamesMin
	}

	// Fallback to Intl
	// Note: narrow is shorter than server's "min", but it's the closest we can get
	return getIntlDayNames('narrow')
}

/**
 * Get a list of month names (full names)
 */
export function getMonthNames(): string[] {
	// Server rendered
	if (typeof globalThis.monthNames !== 'undefined') {
		return globalThis.monthNames
	}

	// Fallback to Intl
	return getIntlMonthNames('long')
}

/**
 * Get a list of month names (short names)
 */
export function getMonthNamesShort(): string[] {
	// Server rendered
	if (typeof globalThis.monthNamesShort !== 'undefined') {
		return globalThis.monthNamesShort
	}

	// Fallback to Intl
	return getIntlMonthNames('short')
}
