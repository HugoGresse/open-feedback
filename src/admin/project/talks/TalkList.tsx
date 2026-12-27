import { useEffect, useRef, useState } from 'react'
import { useAppDispatch, useAppSelector } from '../../../store'
import { toEventDateTime, toStoredDateTime } from './talkDateTime'
import { TalkListItem } from './TalkListItem.tsx'
import {
    getFilteredTalksSelector,
    getTalksFilterSelector,
    getTagsSelector,
    getTracksSelector,
    getTalksAsArraySelector,
    getTalksLoadError,
    isTalkLoadedSelector,
} from '../../../core/talks/talksSelectors'
import { setTalksFilter } from '../../../core/talks/talksActions'
import {
    getSpeakersAsArraySelector,
    getSpeakersListSelector,
} from '../../../core/speakers/speakerSelectors'
import Grid from '@mui/material/Grid'
import { OFListHeader } from '../../baseComponents/layouts/OFListHeader.tsx'
import { addTalk, editTalk } from '../../../core/talks/talksActions'
import { projectApi } from '../../../core/setupType/projectApi'
import { addNotification } from '../../notification/notifcationActions'
import { TalkAddEditPanel } from './TalkAddEditPanel.tsx'
import { addSpeaker } from '../../../core/speakers/speakerActions'
import { useTranslation } from 'react-i18next'
import { getStartTimeSelector } from '../core/projectSelectors'
import type { ProjectDataLoad } from '../utils/useProjectDataLoad'
import { getListStatus } from '../utils/getListStatus'
import { ListPlaceholder } from '../layout/ListPlaceholder.tsx'
import { EventDataBlankState } from '../layout/EventDataBlankState.tsx'
import { useEventDataImport } from '../eventImport/useEventDataImport.tsx'
import type { Speaker, Talk } from '../../../core/models'
import type { TalkFormValues } from './TalkAddEditPanel.tsx'

type EditedTalkFormValues = TalkFormValues & Pick<Talk, 'id'>

export const TalkList = ({ isLoading, onRetry }: ProjectDataLoad) => {
    const addButtonRef = useRef<HTMLButtonElement>(null)
    const dispatch = useAppDispatch()
    const projectVoteStartTime = useAppSelector(getStartTimeSelector)
    const talks = useAppSelector(getFilteredTalksSelector)
    const allTalks = useAppSelector(getTalksAsArraySelector)
    const isLoaded = useAppSelector(isTalkLoadedSelector)
    const loadError = useAppSelector(getTalksLoadError)
    const speakersMap = useAppSelector(getSpeakersListSelector)
    const speakersArray = useAppSelector(getSpeakersAsArraySelector)
    const filter = useAppSelector(getTalksFilterSelector)
    const tags = useAppSelector(getTagsSelector)
    const tracks = useAppSelector(getTracksSelector)
    const [sidePanelOpen, setSidePanelOpen] = useState(false)
    const [editingTalk, setEditTalk] = useState<EditedTalkFormValues | null>(
        null
    )
    const { t } = useTranslation()
    const { openImport, importDialog } = useEventDataImport(addButtonRef)

    useEffect(() => {
        return () => {
            dispatch(setTalksFilter(null))
        }
    }, [dispatch])

    const talkNotReadableCheck = () => {
        if (projectApi.isReadOnly()) {
            dispatch(
                addNotification({
                    type: 'error',
                    message: t('talks.cannotChange'),
                })
            )
            return true
        }
        return false
    }

    const onAddTalkClicked = () => {
        if (talkNotReadableCheck()) return
        setEditTalk(null)
        setSidePanelOpen(true)
    }

    const onEditTalkClicked = (talk: Talk) => {
        if (talkNotReadableCheck()) return
        setEditTalk({
            ...talk,
            // In the event's zone, so the picker edits the event's wall-clock
            // time and saving keeps the stored offset. An invalid DateTime
            // when the talk has no start/end time.
            startTime: toEventDateTime(talk.startTime ?? ''),
            endTime: toEventDateTime(talk.endTime ?? ''),
            speakers: talk.speakers
                ? talk.speakers.map(
                      (id): Speaker =>
                          speakersMap[id]
                              ? speakersMap[id]
                              : { id: id, name: id }
                  )
                : [],
        })
        setSidePanelOpen(true)
    }

    const maybeCloseSidePanel = (shouldContinueAfterSubmit?: boolean) => {
        if (shouldContinueAfterSubmit) {
            return
        }
        setSidePanelOpen(false)
    }

    // The picker values keep their offset (the event's zone); an empty or
    // invalid date ends up as `null`.
    const reformatTalk = (talk: TalkFormValues) => ({
        ...talk,
        startTime: toStoredDateTime(talk.startTime),
        endTime: toStoredDateTime(talk.endTime),
        speakers: talk.speakers.map((speaker) => speaker.id),
    })

    const onCreateFromBlankState = () => {
        // The panel gives the focus back to it: this button is gone by then
        addButtonRef.current?.focus()
        onAddTalkClicked()
    }

    const status = getListStatus({
        isLoading,
        isLoaded,
        hasError: !!loadError,
        totalCount: allTalks.length,
        visibleCount: talks.length,
    })

    return (
        <>
            <OFListHeader
                filterValue={filter}
                filterChange={(value: string) =>
                    dispatch(setTalksFilter(value))
                }
                buttonProcessing={false}
                buttonClick={() => onAddTalkClicked()}
                buttonRef={addButtonRef}
                buttonText={t('talks.addTalks')}
                buttonOptions={
                    openImport && [
                        {
                            label: t('settingsSetup.eventImport.title'),
                            onClick: openImport,
                        },
                    ]
                }
            />

            <TalkAddEditPanel
                isOpen={sidePanelOpen}
                projectVoteStartTime={projectVoteStartTime}
                talk={editingTalk}
                existingTags={tags}
                existingTracks={tracks}
                existingSpeakers={speakersArray}
                onClose={() => maybeCloseSidePanel()}
                onSpeakerAdd={(speaker) => dispatch(addSpeaker(speaker))}
                onSubmit={(talk, shouldContinueAfterSubmit) => {
                    const fixedTalk = reformatTalk(talk)
                    if (editingTalk) {
                        // The form values hold the edited talk id
                        return dispatch(
                            editTalk({ ...fixedTalk, id: editingTalk.id })
                        ).then(() =>
                            maybeCloseSidePanel(shouldContinueAfterSubmit)
                        )
                    }
                    return dispatch(addTalk(fixedTalk)).then(() =>
                        maybeCloseSidePanel(shouldContinueAfterSubmit)
                    )
                }}
            />

            {importDialog}

            <ListPlaceholder
                status={status}
                errorTitle={t('talks.loadError')}
                filter={filter}
                onRetry={onRetry}
            >
                <EventDataBlankState
                    title={t('talks.blankTitle')}
                    description={t('talks.blankDescription')}
                    createText={t('talks.addTalks')}
                    onCreate={onCreateFromBlankState}
                    onImport={openImport}
                />
            </ListPlaceholder>

            {status === 'filled' && (
                <Grid container component="ul">
                    {talks.map((talk) => (
                        <TalkListItem
                            item={talk}
                            key={talk.id}
                            speakers={speakersMap}
                            onEdit={onEditTalkClicked}
                            isRemoveBlocked={talkNotReadableCheck}
                            emptyListFocusRef={addButtonRef}
                            onSpeakerClicked={(speakerName: string) =>
                                dispatch(setTalksFilter(speakerName))
                            }
                        />
                    ))}
                </Grid>
            )}
        </>
    )
}
