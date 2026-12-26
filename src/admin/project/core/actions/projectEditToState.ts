import { deleteField, FieldValue } from 'firebase/firestore'
import type { Project } from '../../../../core/models'
import type { ProjectEditData } from '../projectActionTypes'

/**
 * The project fields to change in the store after an edit: null for the
 * deleted ones. The result of the other Firestore sentinels (`arrayRemove()`)
 * is only known once the project is read again.
 */
export const projectEditToState = (
    projectEdit: ProjectEditData
): Partial<Project> =>
    Object.fromEntries(
        Object.entries(projectEdit).flatMap(([key, value]) => {
            if (!(value instanceof FieldValue)) {
                return [[key, value]]
            }
            return value.isEqual(deleteField()) ? [[key, null]] : []
        })
    )
