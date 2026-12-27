import { describe, expect, it } from 'vitest'
import en from '../../../translations/languages/en.admin.json'
import fr from '../../../translations/languages/fr.admin.json'
import type { ScaleSettings } from '../../../../../functions/src/helpers/scaleVotes'
import {
    changeScale,
    cleanScale,
    createScale,
    type GetDefaultLabels,
    hasMissingLabel,
    isOtherScale,
    setScaleLabel,
} from './scaleSettings'

type DefaultLabels = Record<string, Record<string, Record<string, string>>>

// As useDefaultScaleLabels, in an admin displayed in English
const getDefaultLabels: GetDefaultLabels = (best, stepCount, language) => {
    const translation = { en, fr }[language ?? 'en']
    const labels = translation?.defaultScale as DefaultLabels | undefined
    return labels && Object.values(labels[best][stepCount])
}

const scale = createScale(getDefaultLabels, ['fr', 'de'])

describe('createScale', () => {
    it('is a rating of 5 steps, shown as a row, without N/A', () => {
        expect(scale).toEqual({
            best: 'high',
            labels: ['Very bad', 'Bad', 'OK', 'Good', 'Very good'],
            languages: {
                fr: [
                    'Très mauvaise',
                    'Mauvaise',
                    'Moyenne',
                    'Bonne',
                    'Très bonne',
                ],
            },
            showLabels: false,
            notApplicable: false,
        })
    })
})

describe('changeScale', () => {
    it('replaces the default labels', () => {
        const pace = changeScale(
            scale,
            { best: 'middle', stepCount: 3 },
            getDefaultLabels
        )
        expect(pace).toMatchObject({
            best: 'middle',
            labels: ['Too slow', 'Just right', 'Too fast'],
            languages: { fr: ['Trop lent', 'Comme il faut', 'Trop rapide'] },
        })
    })

    it('replaces the default labels written from an admin in French', () => {
        const french = { ...scale, labels: scale.languages?.fr ?? [] }
        expect(
            changeScale(french, { stepCount: 3 }, getDefaultLabels).labels
        ).toEqual(['Mauvaise', 'Moyenne', 'Bonne'])
    })

    it('keeps its own labels: all of them, or the ends and the middle', () => {
        const own = { ...scale, labels: ['a', 'b', 'c', 'd', 'e'] }
        expect(
            changeScale(own, { best: 'middle' }, getDefaultLabels).labels
        ).toEqual(own.labels)
        expect(
            changeScale(own, { stepCount: 3 }, getDefaultLabels).labels
        ).toEqual(['a', 'c', 'e'])
        expect(
            changeScale(own, { stepCount: 7 }, getDefaultLabels).labels
        ).toEqual(['a', 'Bad', 'Rather bad', 'c', 'Rather good', 'Good', 'e'])
    })

    it('translates the new default labels only, never the previous ones', () => {
        const german = ['1', '2', '3', '4', '5']
        const translated = {
            ...scale,
            languages: { fr: ['Nul', '', '', '', ''], de: german },
        }
        const pace = changeScale(
            translated,
            { best: 'middle' },
            getDefaultLabels
        )
        expect(Object.keys(pace.languages ?? {})).toEqual(['fr'])
        expect(pace.languages?.fr[0]).toBe('Beaucoup trop lent')

        const own = { ...translated, labels: ['a', 'b', 'c', 'd', 'e'] }
        expect(
            changeScale(own, { best: 'middle' }, getDefaultLabels).languages
        ).toEqual(translated.languages)
    })

    describe('back to what it was', () => {
        // As the editor does, each change knows the ones before
        const change = (
            scale: ScaleSettings,
            ...changes: Parameters<typeof changeScale>[1][]
        ) => {
            const earlierScales: ScaleSettings[] = []
            return changes.reduce((scale, change) => {
                earlierScales.unshift(scale)
                return changeScale(
                    scale,
                    change,
                    getDefaultLabels,
                    earlierScales
                )
            }, scale)
        }

        it.each<[string, string[]]>([
            ['default labels', scale.labels],
            ['its own labels', ['a', 'b', 'c', 'd', 'e']],
            ['a label of its own', scale.labels.with(1, 'Meh')],
        ])('has %s and their translations again', (_, labels) => {
            const written = {
                ...scale,
                labels,
                languages: {
                    ...scale.languages,
                    de: ['1', '2', '3', '4', '5'],
                },
            }
            expect(change(written, { stepCount: 3 }, { stepCount: 5 })).toEqual(
                written
            )
            expect(
                change(
                    written,
                    { best: 'middle' },
                    { stepCount: 7 },
                    { best: 'high' },
                    { stepCount: 5 }
                )
            ).toEqual(written)
        })

        it('keeps the ends and the middle written since', () => {
            const written = { ...scale, labels: ['a', 'b', 'c', 'd', 'e'] }
            const sevenSteps = change(written, { stepCount: 7 })
            expect(
                changeScale(
                    setScaleLabel(sevenSteps, 6, 'Great'),
                    { stepCount: 5 },
                    getDefaultLabels,
                    [written]
                ).labels
            ).toEqual(['a', 'b', 'c', 'd', 'Great'])
        })
    })
})

describe('setScaleLabel', () => {
    it('changes a label, or its translation', () => {
        expect(setScaleLabel(scale, 1, 'Meh').labels[1]).toBe('Meh')
        expect(setScaleLabel(scale, 1, 'Schlecht', 'de').languages?.de).toEqual(
            ['', 'Schlecht', '', '', '']
        )
    })
})

describe('isOtherScale', () => {
    it('is another one with other steps or another meaning only', () => {
        expect(isOtherScale(scale, undefined)).toBe(true)
        expect(isOtherScale(scale, { ...scale, best: 'middle' })).toBe(true)
        expect(isOtherScale(scale, { ...scale, labels: ['a'] })).toBe(true)
        expect(
            isOtherScale(scale, {
                ...setScaleLabel(scale, 0, 'Awful'),
                showLabels: true,
                notApplicable: true,
            })
        ).toBe(false)
        expect(isOtherScale(undefined, undefined)).toBe(false)
    })
})

describe('cleanScale', () => {
    it('trims the labels, and drops the empty translations', () => {
        expect(
            cleanScale({
                best: 'high',
                labels: [' Bad', 'OK ', 'Good'],
                languages: { fr: ['', ' ', ''], de: ['', ' Gut ', ''] },
            })
        ).toEqual({
            best: 'high',
            labels: ['Bad', 'OK', 'Good'],
            languages: { de: ['', 'Gut', ''] },
        })
    })
})

describe('hasMissingLabel', () => {
    it('only looks at the labels every attendee can see', () => {
        expect(hasMissingLabel(scale)).toBe(false)
        expect(hasMissingLabel(setScaleLabel(scale, 2, ' '))).toBe(true)
        expect(hasMissingLabel(setScaleLabel(scale, 2, '', 'fr'))).toBe(false)
    })
})
