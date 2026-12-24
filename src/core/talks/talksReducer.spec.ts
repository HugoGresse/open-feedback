import { describe, expect, it, vi } from 'vitest'
import { SELECT_PROJECT } from '../../admin/project/core/projectActionTypes'
import type { Talk } from '../models'
import {
    GET_TALKS_ERROR,
    GET_TALKS_LOADING,
    GET_TALKS_SUCCESS,
} from './talksActionTypes'
import { talksReducer } from './talksReducer'

const loadedState = talksReducer(undefined, {
    type: GET_TALKS_SUCCESS,
    payload: { t1: { id: 't1', title: 'Talk' } as Talk },
})

describe('talksReducer', () => {
    it('forgets the talks of the previous event', () => {
        expect(
            talksReducer(loadedState, { type: SELECT_PROJECT, payload: 'p2' })
        ).toMatchObject({ list: {}, loaded: false })
    })

    it('keeps a failed load apart from an empty one, until it succeeds', () => {
        vi.spyOn(console, 'error').mockImplementation(() => {})
        const loading = talksReducer(undefined, { type: GET_TALKS_LOADING })
        const failed = talksReducer(loading, {
            type: GET_TALKS_ERROR,
            payload: 'offline',
        })
        expect(failed).toMatchObject({
            errorTalksLoad: 'offline',
            loaded: false,
            loading: false,
        })

        expect(
            talksReducer(failed, { type: GET_TALKS_SUCCESS, payload: {} })
        ).toMatchObject({ errorTalksLoad: null, loaded: true })
    })
})
