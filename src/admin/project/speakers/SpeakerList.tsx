import { useRef, useState } from 'react'
import { SpeakerListItem } from './SpeakerListItem.tsx'
import { useAppDispatch, useAppSelector } from '../../../store'
import {
    getFilteredSpeakers,
    getSpeakersAsArraySelector,
    getSpeakersFilter,
    getSpeakersLoadErrorSelector,
    isSpeakersLoadedSelector,
} from '../../../core/speakers/speakerSelectors'
import {
    addSpeaker,
    editSpeaker,
    filterSpeakers,
    removeSpeaker,
} from '../../../core/speakers/speakerActions'
import Grid from '@mui/material/Grid'
import { OFListHeader } from '../../baseComponents/layouts/OFListHeader.tsx'
import { SpeakerAddEditPanel } from './SpeakerAddEditPanel.tsx'
import { projectApi } from '../../../core/setupType/projectApi'
import { addNotification } from '../../notification/notifcationActions'
import { useTranslation } from 'react-i18next'
import { getTalks } from '../../../core/talks/talksActions'
import { filterMap, isEmptyMap } from '../../../utils/mapUtils'
import { SimpleDialog } from '../../baseComponents/layouts/SimpleDialog.tsx'
import { TranslatedTypography } from '../../baseComponents/TranslatedTypography.tsx'
import type { ProjectDataLoad } from '../utils/useProjectDataLoad'
import { getListStatus } from '../utils/getListStatus'
import { ListPlaceholder } from '../layout/ListPlaceholder.tsx'
import { EventDataBlankState } from '../layout/EventDataBlankState.tsx'
import { useEventDataImport } from '../eventImport/useEventDataImport.tsx'
import { prepareFocusAfterRemoval } from '../../utils/focusAfterRemoval'
import type { Speaker, TalksMap } from '../../../core/models'

interface SpeakerToRemoveData {
    speaker: Speaker
    /** Talks using the speaker, keyed by talk id. */
    linkedTalks: TalksMap
}

export const SpeakerList = ({ isLoading, onRetry }: ProjectDataLoad) => {
    const addButtonRef = useRef<HTMLButtonElement>(null)
    const dispatch = useAppDispatch()
    const speakers = useAppSelector(getFilteredSpeakers)
    const allSpeakers = useAppSelector(getSpeakersAsArraySelector)
    const isLoaded = useAppSelector(isSpeakersLoadedSelector)
    const loadError = useAppSelector(getSpeakersLoadErrorSelector)
    const filter = useAppSelector(getSpeakersFilter)
    const [sidePanelOpen, setSidePanelOpen] = useState(false)
    const [editingSpeaker, setEditSpeaker] = useState<Speaker | null>(null)
    const [speakerToRemoveData, setSpeakerToRemoveData] =
        useState<SpeakerToRemoveData | null>()
    // The dialog keeps the focus until it is gone
    const moveFocusAfterDialog = useRef<(() => void) | null>(null)
    const [isRemovingSpeaker, setIsRemovingSpeaker] = useState(false)
    const { t } = useTranslation()
    const { openImport, importDialog } = useEventDataImport(addButtonRef)

    const speakerNotReadableCheck = () => {
        if (projectApi.isReadOnly()) {
            dispatch(
                addNotification({
                    type: 'error',
                    message: t('speakers.cannotChange'),
                })
            )
            return true
        }
        return false
    }

    const onAddSpeakerClicked = () => {
        if (speakerNotReadableCheck()) return
        setSidePanelOpen(true)
    }

    const onEditSpeakerClicked = (speaker: Speaker) => {
        if (speakerNotReadableCheck()) return
        setEditSpeaker(speaker)
        setSidePanelOpen(true)
    }

    const onRemoveSpeakerClicked = async (
        speaker: Speaker,
        button: HTMLButtonElement
    ) => {
        if (speakerNotReadableCheck()) return
        const moveFocus = prepareFocusAfterRemoval(button, addButtonRef)

        const talks = await dispatch(getTalks())
        if (!talks) {
            // Talks failed to load (already notified): the usage is unknown
            return
        }
        const linkedTalks = filterMap(
            talks,
            (talk) => talk.speakers && talk.speakers.includes(speaker.id)
        )
        const isUsed = !isEmptyMap(linkedTalks)

        if (!isUsed) {
            await dispatch(removeSpeaker(speaker))
            moveFocus()
            return
        }
        moveFocusAfterDialog.current = moveFocus
        setSpeakerToRemoveData({
            speaker,
            linkedTalks,
        })
    }

    const maybeCloseSidePanel = (shouldContinueAfterSubmit?: boolean) => {
        if (shouldContinueAfterSubmit) {
            return
        }
        setSidePanelOpen(false)
        setEditSpeaker(null)
    }

    const onCreateFromBlankState = () => {
        // The panel gives the focus back to it: this button is gone by then
        addButtonRef.current?.focus()
        onAddSpeakerClicked()
    }

    const status = getListStatus({
        isLoading,
        isLoaded,
        hasError: !!loadError,
        totalCount: allSpeakers.length,
        visibleCount: speakers.length,
    })

    return (
        <>
            <OFListHeader
                filterValue={filter}
                filterChange={(value: string) =>
                    dispatch(filterSpeakers(value))
                }
                buttonClick={onAddSpeakerClicked}
                buttonRef={addButtonRef}
                buttonText={t('speakers.addButton')}
                buttonOptions={
                    openImport && [
                        {
                            label: t('settingsSetup.eventImport.title'),
                            onClick: openImport,
                        },
                    ]
                }
            />

            <SpeakerAddEditPanel
                isOpen={sidePanelOpen}
                speaker={editingSpeaker}
                onClose={() => maybeCloseSidePanel()}
                onSubmit={(speaker, shouldContinueAfterSubmit) => {
                    if (editingSpeaker) {
                        // The form values hold the edited speaker id
                        return dispatch(
                            editSpeaker({ ...speaker, id: editingSpeaker.id })
                        ).then(() =>
                            maybeCloseSidePanel(shouldContinueAfterSubmit)
                        )
                    }
                    return dispatch(addSpeaker(speaker)).then(() =>
                        maybeCloseSidePanel(shouldContinueAfterSubmit)
                    )
                }}
            />

            <SimpleDialog
                onClose={() => setSpeakerToRemoveData(null)}
                onConfirm={() => {
                    // The dialog is only open while a speaker is selected
                    if (!speakerToRemoveData) {
                        return
                    }
                    dispatch(removeSpeaker(speakerToRemoveData.speaker)).then(
                        () => {
                            setSpeakerToRemoveData(null)
                            setIsRemovingSpeaker(false)
                        }
                    )
                }}
                title={t('speakers.removeConfirmTitle')}
                cancelText={t('common.cancel')}
                confirmText={t('speakers.removeConfirmButton')}
                confirmLoading={isRemovingSpeaker}
                open={!!speakerToRemoveData}
                onExited={() => {
                    // React removes the dialog right after this call
                    setTimeout(() => moveFocusAfterDialog.current?.())
                }}
            >
                <TranslatedTypography i18nKey="speakers.removeConfirmDesc" />
                <ul style={{ listStyle: 'inside' }}>
                    {speakerToRemoveData &&
                        Object.keys(speakerToRemoveData.linkedTalks).map(
                            (talkId) => {
                                return (
                                    <li key={talkId}>
                                        {
                                            speakerToRemoveData.linkedTalks[
                                                talkId
                                            ].title
                                        }
                                    </li>
                                )
                            }
                        )}
                </ul>
            </SimpleDialog>

            {importDialog}

            <ListPlaceholder
                status={status}
                errorTitle={t('speakers.loadError')}
                filter={filter}
                onRetry={onRetry}
            >
                <EventDataBlankState
                    title={t('speakers.blankTitle')}
                    description={t('speakers.blankDescription')}
                    createText={t('speakers.addButton')}
                    onCreate={onCreateFromBlankState}
                    onImport={openImport}
                />
            </ListPlaceholder>

            {status === 'filled' && (
                <Grid container component="ul">
                    {speakers.map((speaker) => (
                        <SpeakerListItem
                            speaker={speaker}
                            key={speaker.id}
                            onEdit={onEditSpeakerClicked}
                            onRemove={onRemoveSpeakerClicked}
                        />
                    ))}
                </Grid>
            )}
        </>
    )
}
