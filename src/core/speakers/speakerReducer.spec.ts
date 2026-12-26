import { expect, it, vi } from 'vitest'
import { GET_SPEAKERS_ERROR, GET_SPEAKERS_SUCCESS } from './speakerActionTypes'
import { speakerReducer } from './speakerReducer'

it('keeps a failed load apart from an empty one, until it succeeds', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const failed = speakerReducer(undefined, {
        type: GET_SPEAKERS_ERROR,
        payload: new Error('offline'),
    })
    expect(failed).toMatchObject({
        errorSpeakersLoad: 'Error: offline',
        loaded: false,
    })

    expect(
        speakerReducer(failed, { type: GET_SPEAKERS_SUCCESS, payload: {} })
    ).toMatchObject({ errorSpeakersLoad: null, loaded: true })
})
