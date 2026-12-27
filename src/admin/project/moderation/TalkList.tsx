import { useEffect, useState } from 'react'
import { TalkListItem } from './TalkListItem.tsx'
import { useAppDispatch, useAppSelector } from '../../../store'
import { getSpeakersListSelector } from '../../../core/speakers/speakerSelectors'
import Grid from '@mui/material/Grid'
import { OFListHeader } from '../../baseComponents/layouts/OFListHeader.tsx'
import {
    getFilteredTalksSelector,
    getTalksAsArraySelector,
    getTalksFilterSelector,
    getTalksLoadError,
    isTalkLoadedSelector,
} from '../../../core/talks/talksSelectors'
import { setTalksFilter } from '../../../core/talks/talksActions'
import { hideVote, unhideVote } from './moderationActions'
import {
    canModerateSelector,
    getTextVotesErrorSelector,
    getTextVotesSelector,
    isTextVotesLoadedSelector,
} from './moderationSelectors'
import { getSelectedProjectSelector } from '../core/projectSelectors'
import Alert from '@mui/material/Alert'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { ProjectDataLoad } from '../utils/useProjectDataLoad'
import { getListStatus } from '../utils/getListStatus'
import { ListPlaceholder } from '../layout/ListPlaceholder.tsx'
import { ModerationBlankState } from './ModerationBlankState.tsx'
import { getPage } from './getPage'
import { getCommentedTalks, getTalkComments } from './getCommentedTalks'
import { SimpleDialog } from '../../baseComponents/layouts/SimpleDialog.tsx'
import { TranslatedTypography } from '../../baseComponents/TranslatedTypography.tsx'
import { VOTE_STATUS_ACTIVE, VOTE_STATUS_HIDDEN } from '../../../core/contants'
import { OFPagination } from '../../baseComponents/layouts/OFPagination.tsx'
import type { ModerationTextVote } from './moderationActionTypes'

const itemPerPage = 10
export const TalkList = ({ isLoading, onRetry }: ProjectDataLoad) => {
    const dispatch = useAppDispatch()
    const talks = useAppSelector(getFilteredTalksSelector)
    const allTalks = useAppSelector(getTalksAsArraySelector)
    const isTalksLoaded = useAppSelector(isTalkLoadedSelector)
    const talksError = useAppSelector(getTalksLoadError)
    const votesWithTalkId = useAppSelector(getTextVotesSelector)
    const filter = useAppSelector(getTalksFilterSelector)
    const speakersMap = useAppSelector(getSpeakersListSelector)
    const isVotesLoaded = useAppSelector(isTextVotesLoadedSelector)
    const votesError = useAppSelector(getTextVotesErrorSelector)
    const canModerate = useAppSelector(canModerateSelector)
    const isPrivate = useAppSelector(
        (state) => !!getSelectedProjectSelector(state)?.privateComments
    )
    const { t } = useTranslation()

    const [currentPage, setPage] = useState(1)
    const [selectedVote, setSelectedVote] = useState<ModerationTextVote | null>(
        null
    )
    const [changingVote, setChangingVote] = useState<ModerationTextVote | null>(
        null
    )
    const [savingVote, setSavingVote] = useState<ModerationTextVote | null>(
        null
    )

    const commentedTalks = getCommentedTalks(talks, votesWithTalkId)
    const { items, page, pageCount } = getPage(
        commentedTalks,
        currentPage,
        itemPerPage
    )
    const status = getListStatus({
        isLoading,
        isLoaded: isVotesLoaded && isTalksLoaded,
        hasError: !!votesError || !!talksError,
        totalCount: getCommentedTalks(allTalks, votesWithTalkId).length,
        visibleCount: commentedTalks.length,
    })

    const unhideDescription = isPrivate
        ? 'moderation.unhideDialogDescriptionPrivate'
        : 'moderation.unhideDialogDescription'
    const isChangingVoteHide =
        changingVote && changingVote.status === VOTE_STATUS_ACTIVE

    const movePage = (newPage: number) => {
        setPage(newPage)
    }

    const changeFilter = (value: string) => {
        setPage(1)
        dispatch(setTalksFilter(value))
    }

    useEffect(() => {
        return () => {
            dispatch(setTalksFilter(null))
        }
    }, [dispatch])

    return (
        <>
            <OFListHeader filterValue={filter} filterChange={changeFilter} />

            <ListPlaceholder
                status={status}
                errorTitle={t('moderation.loadError')}
                filter={filter}
                onRetry={onRetry}
            >
                <ModerationBlankState hasTalks={allTalks.length > 0} />
            </ListPlaceholder>

            {status === 'filled' && canModerate === false && (
                <Alert severity="info" sx={{ marginBottom: 2 }}>
                    {t('moderation.readOnly')}
                </Alert>
            )}

            {status === 'filled' && (
                <Grid container component="ul">
                    {items.map((talk) => (
                        <TalkListItem
                            talk={talk}
                            key={talk.id}
                            speakers={speakersMap}
                            votes={getTalkComments(votesWithTalkId, talk.id)}
                            onSpeakerClicked={changeFilter}
                            onVoteExpandClick={setSelectedVote}
                            onVoteHideClick={
                                canModerate ? setChangingVote : undefined
                            }
                        />
                    ))}

                    <OFPagination
                        count={pageCount}
                        current={page}
                        onChange={(_event: unknown, page: number) =>
                            movePage(page)
                        }
                    />
                </Grid>
            )}

            <SimpleDialog
                onClose={() => setSelectedVote(null)}
                onConfirm={() => setSelectedVote(null)}
                title={'Vote ' + (selectedVote && selectedVote.voteId)}
                confirmText={t('common.close')}
                open={!!selectedVote}
            >
                <Typography>{selectedVote && selectedVote.text}</Typography>
            </SimpleDialog>

            <SimpleDialog
                onClose={() => setChangingVote(null)}
                onConfirm={async () => {
                    // The dialog is only open while a vote is selected
                    if (!changingVote || changingVote === savingVote) {
                        return
                    }
                    setSavingVote(changingVote)
                    if (changingVote.status === VOTE_STATUS_HIDDEN) {
                        await dispatch(unhideVote(changingVote))
                    } else {
                        await dispatch(hideVote(changingVote))
                    }
                    // The dialog may be the one of another vote by now
                    const clearIfSaved = (vote: ModerationTextVote | null) =>
                        vote === changingVote ? null : vote
                    setChangingVote(clearIfSaved)
                    setSavingVote(clearIfSaved)
                }}
                title={t(
                    isChangingVoteHide
                        ? 'moderation.hideDialogTitle'
                        : 'moderation.unhideDialogTitle'
                )}
                confirmText={t(
                    isChangingVoteHide
                        ? 'moderation.hideDialogTitle'
                        : 'moderation.unhideDialogConfirm'
                )}
                cancelText={t('common.cancel')}
                open={!!changingVote}
                confirmLoading={!!changingVote && changingVote === savingVote}
            >
                <TranslatedTypography
                    i18nKey={
                        isChangingVoteHide
                            ? 'moderation.hideDialogDescription'
                            : unhideDescription
                    }
                />
            </SimpleDialog>
        </>
    )
}
