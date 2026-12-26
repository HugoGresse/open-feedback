import type { AppThunk } from '../../../../store'
import type { Project } from '../../../../core/models'
import {
    getSelectedProjectIdOrThrowSelector,
    getSelectedProjectSelector,
} from '../projectSelectors'
import { fireStoreMainInstance } from '../../../../firebase.ts'
import { deleteField, doc, setDoc } from 'firebase/firestore'
import { fixVoteItemLanguages } from './fixVoteItemLanguages'
import { addNotification } from '../../../notification/notifcationActions'
import {
    EDIT_PROJECT_ERROR,
    EDIT_PROJECT_SUCCESS,
    type ProjectEditData,
} from '../projectActionTypes'
import { deleteOldFilesIfNewValueDiffer } from '../../utils/storage/deleteImageIfPossible'
import { getSortedVoteItemsSelector } from '../../settings/votingForm/votingFormSelectors'
import { getVoteItems } from '../../settings/votingForm/votingFormActions.tsx'
import { projectEditToState } from './projectEditToState'

/**
 * `getStoreChanges` gives the store the result of the Firestore sentinels of
 * the edit other than `deleteField()`, from the project once it is saved.
 */
export const editProject =
    (
        projectData: ProjectEditData & Pick<Partial<Project>, 'languages'>,
        getStoreChanges?: (savedProject: Project) => Partial<Project>
    ): AppThunk<Promise<void>> =>
    (dispatch, getState) => {
        const currentProject = getSelectedProjectSelector(getState())
        const projectId = getSelectedProjectIdOrThrowSelector(getState())

        dispatch(getVoteItems())
        const fixedProject: ProjectEditData = {
            ...fixProjectVoteRange(projectData),
            ...fixVoteItemLanguages(
                projectData.languages,
                getSortedVoteItemsSelector(getState())
            ),
        }

        return setDoc(
            doc(fireStoreMainInstance, 'projects', projectId),
            fixedProject,
            { merge: true }
        )
            .then(() => {
                dispatch(
                    addNotification({
                        type: 'success',
                        i18nkey: 'project.saveSuccess',
                    })
                )

                const savedProject = getSelectedProjectSelector(getState())
                dispatch({
                    type: EDIT_PROJECT_SUCCESS,
                    payload: {
                        ...projectEditToState(fixedProject),
                        ...(savedProject && getStoreChanges?.(savedProject)),
                    },
                })
                dispatch(
                    deleteOldFilesIfNewValueDiffer(
                        projectId,
                        currentProject,
                        fixedProject,
                        ['favicon', 'logoSmall']
                    )
                )
            })
            .catch((err: unknown) => {
                dispatch(
                    addNotification({
                        type: 'error',
                        i18nkey: 'project.saveFail',
                    })
                )

                dispatch({
                    type: EDIT_PROJECT_ERROR,
                    payload: String(err),
                })
            })
    }

/**
 * Mutate project object base on vote range change. When restricted vote date are unselected from an event, we need to
 * remove the voteEndTime and voteStartTime from the DB.
 * @param project
 */
const fixProjectVoteRange = (project: ProjectEditData): ProjectEditData => {
    const editedValues = {
        ...project,
    }
    if (
        !editedValues.restrictVoteRange &&
        editedValues.restrictVoteRange !== undefined
    ) {
        editedValues.voteStartTime = deleteField()
        editedValues.voteEndTime = deleteField()
    }
    delete editedValues.restrictVoteRange
    return editedValues
}
