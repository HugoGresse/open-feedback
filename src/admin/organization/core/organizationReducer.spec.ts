import { describe, expect, it } from 'vitest'
import type { Organization, VoteItem } from '../../../core/models'
import { SAVE_VOTEITEMS_SUCCESS } from '../../project/settings/votingForm/votingFormActionTypes.tsx'
import { GET_ORGANIZATIONS_SUCCESS } from './organizationActionTypes'
import { adminOrganizationReducer } from './organizationReducer'

const item = (id: string): VoteItem => ({ id, name: id, type: 'boolean' })
const organization = (id: string, voteItems: VoteItem[]) =>
    ({ id, name: id, voteItems }) as Organization

describe('adminOrganizationReducer', () => {
    it('has the saved vote items, for the form to be opened again', () => {
        const state = adminOrganizationReducer(undefined, {
            type: GET_ORGANIZATIONS_SUCCESS,
            payload: [organization('o1', []), organization('o2', [item('b')])],
        })
        expect(
            adminOrganizationReducer(state, {
                type: SAVE_VOTEITEMS_SUCCESS,
                payload: [item('a')],
                documentId: 'o1',
            }).data.organizations
        ).toEqual([
            organization('o1', [item('a')]),
            organization('o2', [item('b')]),
        ])
    })
})
