import { useState } from 'react'
import Grid from '@mui/material/Grid'
import { styled, type Theme } from '@mui/material/styles'
import { COLORS } from '../../../constants/colors'
import { useHotkeys } from 'react-hotkeys-hook'
import useMediaQuery from '@mui/material/useMediaQuery'
import { Step1 } from './Step1.tsx'
import { Step2 } from './Step2.tsx'
import { Step3 } from './Step3.tsx'
import { useAppDispatch, useAppSelector } from '../../../store'
import { isNotificationOpenSelector } from '../../notification/notificationSelectors'
import { getNewProjectId } from '../core/projectUtils'
import {
    PROJECT_TYPE_JSONIMPORT,
    PROJECT_TYPE_OPENFEEDBACK,
} from '../../../core/setupType/projectApi'
import { useTranslation } from 'react-i18next'
import { sleep } from '../../../utils/sleep'
import {
    fillDefaultVotingForm,
    getVoteItems,
    saveVoteItems,
} from '../settings/votingForm/votingFormActions.tsx'
import { getProjectPageUrl } from '../utils/redirectToProject'
import { RoutingMap } from '../../RoutingMap'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import { DialogContent } from '@mui/material'
import { LoaderMatchParent } from '../../../baseComponents/customComponent/LoaderMatchParent.tsx'
import { newProject } from '../core/actions/newProject'
import { importEventData } from '../core/actions/importEventData'
import {
    selectProject,
    unselectProject,
} from '../core/actions/selectUnselectProject'
import { getProject } from '../core/actions/getProject'
import { NO_ORGANIZATION_FAKE_ID } from '../../organization/core/organizationConstants'
import { useNavigate } from '../../../utils/router'
import type { WizardSetupType } from '../../../core/models'
import type { EventData } from '../../../core/setupType/eventDataNormalization'
import type { NewProjectData } from '../core/actions/newProject'
import type { Step3Values } from './Step3.tsx'

// Grid v1 containers had width: 100%, v2 ones don't
const Container = styled(Grid)({
    width: '100%',
    minHeight: '100vh',
    minWidth: '100vw',
})

const LeftContainer = styled(Grid)({
    background: COLORS.ADMIN_BACKGROUND_LIGHT,
})

const RightContainer = styled(Grid)({
    background: COLORS.ADMIN_PRIMARY,
})

export interface NewProjectProps {
    organizationId: string
    onCancel: () => void
}

export const NewProject = ({ organizationId, onCancel }: NewProjectProps) => {
    const dispatch = useAppDispatch()
    const navigate = useNavigate()
    const { t } = useTranslation()

    const projectIdDefaultValue = getNewProjectId()
    const [currentStep, setCurrentStep] = useState(1)
    const [projectName, setProjectName] = useState('')
    const [projectId, setProjectId] = useState(projectIdDefaultValue)
    const [projectType, setProjectType] = useState<WizardSetupType>(
        PROJECT_TYPE_OPENFEEDBACK
    )
    const [useOrganizationSettings, setUseOrganizationSettings] = useState(
        organizationId !== NO_ORGANIZATION_FAKE_ID
    )
    const [step3Data, setStep3Data] = useState<Step3Values>()
    const [isCreatingEvent, setCreatingEvent] = useState(false)
    // Was <Hidden lgDown>: the right panel only shows from lg up
    const isLgUp = useMediaQuery((theme: Theme) => theme.breakpoints.up('lg'), {
        noSsr: true,
    })

    const isNotificationOpen = useAppSelector(isNotificationOpenSelector)
    useHotkeys('esc', onCancel, {
        // Escape closes the notification first
        enabled: !isCreatingEvent && !isNotificationOpen,
        enableOnFormTags: true,
        // Of an input method (229 for Safari), already used, or still held after
        // it closed a menu
        ignoreEventWhen: (event) =>
            event.isComposing ||
            event.keyCode === 229 ||
            event.defaultPrevented ||
            event.repeat,
    })

    const createEvent = (
        projectId: string,
        useOrganizationSettings: boolean,
        data: NewProjectData,
        importData?: EventData
    ) => {
        setCreatingEvent(true)
        return dispatch(
            newProject(organizationId, projectId, data, useOrganizationSettings)
        )
            .then((projectId) => {
                if (!projectId) {
                    return Promise.reject('Event not created')
                }
                return Promise.all([
                    dispatch(getProject(projectId)),
                    dispatch(selectProject(projectId)),
                ])
            })
            .then(async () => {
                if (importData) {
                    await dispatch(importEventData(projectId, importData))
                }
                if (!useOrganizationSettings) {
                    await dispatch(fillDefaultVotingForm(t))
                    await dispatch(saveVoteItems(true))
                    // The votes were saved in db but the query to retrieve does not return them if queried directly after (sometimes)
                    await sleep(1000)
                }
                await dispatch(getProject(projectId, true))
                await dispatch(getVoteItems())

                setCreatingEvent(false)
                navigate(getProjectPageUrl(projectId, RoutingMap.talks))
            })
            .catch(() => {
                setCreatingEvent(false)
                // The event may be created and selected already: left
                // selected, the organization pages would upload their images
                // to its folder (uploadImage), deleted with the event.
                void dispatch(unselectProject())
            })
    }

    return (
        <Container container>
            <LeftContainer size={{ xs: 12, lg: 9 }}>
                {currentStep === 1 && (
                    <Step1
                        onCancel={onCancel}
                        onSubmit={(projectName, projectId) => {
                            setCurrentStep(2)
                            setProjectName(projectName)
                            if (projectId !== projectIdDefaultValue) {
                                setProjectId(projectId.trim().toLowerCase())
                            } else {
                                setProjectId(projectId)
                            }
                        }}
                        initialValues={{ name: projectName, id: projectId }}
                    />
                )}
                {currentStep === 2 && (
                    <Step2
                        onCancel={onCancel}
                        onBack={() => setCurrentStep(1)}
                        onSubmit={(newProjectType, useOrganizationSettings) => {
                            if (newProjectType === PROJECT_TYPE_OPENFEEDBACK) {
                                return createEvent(
                                    projectId,
                                    useOrganizationSettings,
                                    {
                                        name: projectName,
                                        setupType: newProjectType,
                                    }
                                )
                            }
                            setProjectType(newProjectType)
                            setUseOrganizationSettings(useOrganizationSettings)
                            if (projectType !== newProjectType) {
                                setStep3Data(undefined)
                            }
                            setCurrentStep(3)
                        }}
                        displayOrganizationSettings={
                            organizationId !== NO_ORGANIZATION_FAKE_ID
                        }
                        initialValues={{
                            projectType: projectType,
                            useOrganizationSettings: useOrganizationSettings,
                        }}
                    />
                )}

                {currentStep === 3 && (
                    <Step3
                        onCancel={onCancel}
                        onBack={(data) => {
                            setStep3Data(data)
                            setCurrentStep(2)
                        }}
                        initialValues={step3Data}
                        projectType={projectType}
                        onSubmit={({ projectType, config }) => {
                            // Importing a JSON file creates a regular,
                            // editable openfeedbackv1 event: the talks and
                            // speakers are written to Firestore rather than
                            // proxied like the JSON URL setup.
                            if (projectType === PROJECT_TYPE_JSONIMPORT) {
                                return createEvent(
                                    projectId,
                                    useOrganizationSettings,
                                    {
                                        name: projectName,
                                        setupType: PROJECT_TYPE_OPENFEEDBACK,
                                    },
                                    config.jsonData
                                )
                            }
                            return createEvent(
                                projectId,
                                useOrganizationSettings,
                                {
                                    name: projectName,
                                    setupType: projectType,
                                    config: config,
                                }
                            )
                        }}
                    />
                )}
            </LeftContainer>

            {isLgUp && <RightContainer size={{ sm: 3 }} />}
            <Dialog
                aria-labelledby="creating-event-waiting"
                slotProps={{ transition: { role: 'presentation' } }}
                open={isCreatingEvent}
            >
                <DialogTitle id="creating-event-waiting">
                    {t('newEvent.dialogCreating')}
                </DialogTitle>
                <DialogContent>
                    <LoaderMatchParent height="80px" />
                </DialogContent>
            </Dialog>
        </Container>
    )
}
