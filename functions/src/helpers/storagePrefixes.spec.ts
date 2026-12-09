import { describe, expect, it, vi } from 'vitest'
import {
    deleteStoragePrefixes,
    organizationStoragePrefixes,
    projectStoragePrefixes,
} from './storagePrefixes'

const deleteFiles = vi.hoisted(() => vi.fn(async () => undefined))

vi.mock('firebase-admin', () => ({
    storage: () => ({ bucket: () => ({ deleteFiles }) }),
}))

// What a bucket prefix listing matches: the object name starts with it.
const matches = (prefixes: string[], path: string) =>
    prefixes.some((prefix) => path.startsWith(prefix))

describe('projectStoragePrefixes', () => {
    it('covers the event folder and the legacy uploads folder', () => {
        expect(projectStoragePrefixes('abc')).toEqual([
            'projects/abc/',
            'uploads/abc/',
        ])
    })

    it('matches only the files of that event', () => {
        const prefixes = projectStoragePrefixes('abc')
        expect(matches(prefixes, 'projects/abc/x1_logo.png')).toBe(true)
        expect(matches(prefixes, 'uploads/abc/logo.png')).toBe(true)
        expect(matches(prefixes, 'projects/abcd/x1_logo.png')).toBe(false)
        expect(matches(prefixes, 'uploads/abcd/logo.png')).toBe(false)
        expect(matches(prefixes, 'organizations/abc/x1_logo.png')).toBe(false)
        expect(matches(prefixes, 'users/abc/avatar.png')).toBe(false)
    })

    it.each(['', 'a/b', '/'])('refuses the id "%s"', (id) => {
        expect(() => projectStoragePrefixes(id)).toThrow()
    })
})

describe('organizationStoragePrefixes', () => {
    it('covers the organization folder and the legacy uploads folder', () => {
        expect(organizationStoragePrefixes('org1')).toEqual([
            'organizations/org1/',
            'uploads/org1/',
        ])
    })

    it('matches only the files of that organization', () => {
        const prefixes = organizationStoragePrefixes('org1')
        expect(matches(prefixes, 'organizations/org1/x1_logo.png')).toBe(true)
        expect(matches(prefixes, 'organizations/org10/x1_logo.png')).toBe(false)
        expect(matches(prefixes, 'projects/org1/x1_logo.png')).toBe(false)
    })

    it.each(['', 'a/b'])('refuses the id "%s"', (id) => {
        expect(() => organizationStoragePrefixes(id)).toThrow()
    })
})

describe('deleteStoragePrefixes', () => {
    it('deletes every prefix of the default bucket', async () => {
        await deleteStoragePrefixes(['projects/abc/', 'uploads/abc/'])

        expect(deleteFiles).toHaveBeenCalledTimes(2)
        expect(deleteFiles).toHaveBeenCalledWith({ prefix: 'projects/abc/' })
        expect(deleteFiles).toHaveBeenCalledWith({ prefix: 'uploads/abc/' })
    })
})
