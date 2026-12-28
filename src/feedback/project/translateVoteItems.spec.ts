import { describe, expect, it } from 'vitest'
import type { VoteItem } from '../../core/models'
import { translateVoteItems } from './translateVoteItems'

const fun: VoteItem = {
    id: 'fun',
    type: 'boolean',
    name: 'Fun',
    languages: { 'fr-CA': 'Comique', fr: 'Drôle', de: '' },
}
const pace: VoteItem = {
    id: 'pace',
    type: 'scale',
    name: 'The pace was',
    languages: { fr: 'Le rythme était' },
    scale: {
        best: 'middle',
        labels: ['Too slow', 'Just right', 'Too fast'],
        languages: { fr: ['Trop lent', '', 'Trop rapide'] },
    },
}

const getName = (language?: string) =>
    translateVoteItems([fun], language)[0].name

describe('translateVoteItems', () => {
    it('takes the language, then the same language of another region', () => {
        expect(getName('fr')).toBe('Drôle')
        expect(getName('fr-CA')).toBe('Comique')
        expect(getName('fr-CH')).toBe('Comique')
    })

    it('keeps the default name without a translation', () => {
        expect(getName('es')).toBe('Fun')
        expect(getName('de')).toBe('Fun')
        expect(getName()).toBe('Fun')
        expect(translateVoteItems(undefined, 'fr')).toEqual([])
    })

    it('translates the labels of a scale, except the ones left empty', () => {
        const [french] = translateVoteItems([pace], 'fr-FR')
        expect(french.name).toBe('Le rythme était')
        expect(french.scale?.labels).toEqual([
            'Trop lent',
            'Just right',
            'Trop rapide',
        ])
        expect(translateVoteItems([pace], 'en')[0].scale?.labels).toEqual(
            pace.scale?.labels
        )
    })
})
