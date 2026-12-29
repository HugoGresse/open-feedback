import { type ChangeEvent, useEffect, useId, useState } from 'react'
import { Button } from '../../../baseComponents/ui/Button.tsx'
import {
    DeleteIcon,
    InfoIcon,
    SaveIcon,
} from '../../../baseComponents/ui/Icon.tsx'
import { Text } from '../../../baseComponents/ui/Text.tsx'
import { GridItem } from '../../layout/Grid.tsx'
import { TalkVoteTextResult } from './TalkVoteTextResult.tsx'
import { findTextVote } from './findTextVote.ts'
import { showTextVote, type TextVoteFormState } from './textVoteForm.ts'
import { Trans, useTranslation } from 'react-i18next'
import { COMMENT_MAX_LENGTH, VOTE_STATUS_HIDDEN } from '../../../core/contants'
import { getUserSelector } from '../../auth/authSelectors'
import { arePrivateCommentsSelector } from '../../project/projectSelectors'
import { getUserVotesSettledSelector } from '../../vote/voteSelectors'
import { useAppSelector } from '../../../store'
import type { Vote, VoteItem } from '../../../core/models'
import type { OnVoteChange } from '../TalkVote.tsx'
import type { TextVoteResult } from '../core/getVoteResultSelectorSelector'
import styles from './TalkVoteText.module.css'

interface TalkVoteTextProps {
    /** The user votes on this vote item. */
    currentUserVotes?: Vote[]
    onVoteChange: OnVoteChange
    voteItem: VoteItem
    voteResult?: TextVoteResult[]
    chipColors?: string[]
}

export const TalkVoteText = ({
    currentUserVotes,
    onVoteChange,
    voteItem,
    voteResult,
    chipColors,
}: TalkVoteTextProps) => {
    const { t } = useTranslation()
    const titleId = useId()
    const arePrivateComments = useAppSelector(arePrivateCommentsSelector)
    const userId = useAppSelector((state) => getUserSelector(state)?.uid)
    const [data, setData] = useState<TextVoteFormState>({
        comment: '',
        status: null,
        dataLoaded: useAppSelector(getUserVotesSettledSelector),
    })

    useEffect(() => {
        if (!data.vote) {
            const foundTextVote = findTextVote(currentUserVotes)
            // A refused write can bring back a vote of the former user
            if (foundTextVote && foundTextVote.userId === userId) {
                setData((form) => showTextVote(form, foundTextVote))
            }
        }
    }, [currentUserVotes, data.vote, userId])

    // Signed out in another tab: the next user may have their own comment, which
    // the buttons would edit or delete
    if (data.vote && data.vote.userId !== userId) {
        setData({ comment: '', status: null, dataLoaded: false, vote: null })
    }

    const onTextChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
        const comment = event.target.value
        setData((form) => ({ ...form, comment }))
    }

    // data.vote is no longer a user vote when it failed to save
    const textVote = findTextVote(currentUserVotes, data.vote?.id)

    const onVoteDelete = () => {
        setData((form) => ({
            ...form,
            comment: '',
            status: null,
            vote: null,
        }))
        if (textVote) {
            onVoteChange(voteItem, null, textVote)
        }
    }

    const saveUpdateKey = textVote ? 'comment.update' : 'comment.save'

    return (
        <GridItem className={styles.item} data-testid="VoteItem">
            <Text id={titleId} variant="h6" as="h3">
                {voteItem.name}
            </Text>
            <div className={styles.field}>
                {/* The hidden copy of the text gives the field its height */}
                <div className={styles.autoSize} data-text={data.comment}>
                    <textarea
                        className={styles.textarea}
                        rows={1}
                        maxLength={COMMENT_MAX_LENGTH}
                        aria-labelledby={titleId}
                        placeholder={t('comment.placeholder')}
                        onChange={onTextChange}
                        value={data.comment}
                    />
                </div>
            </div>
            {arePrivateComments && (
                <Text
                    variant="body2"
                    color="secondary"
                    className={styles.private}
                >
                    {t('comment.private')}
                </Text>
            )}
            {data.status && data.status === VOTE_STATUS_HIDDEN && (
                <div className={styles.hidden}>
                    <InfoIcon />
                    <Trans i18nKey="comment.hidden" />
                </div>
            )}

            {data.comment && (
                <div className={styles.buttons}>
                    <Button onClick={onVoteDelete}>
                        <DeleteIcon />
                        <Trans i18nKey="comment.delete">Delete comment</Trans>
                    </Button>

                    <Button
                        variant="contained"
                        color="secondary"
                        onClick={() =>
                            onVoteChange(voteItem, data.comment, textVote)
                        }
                    >
                        <SaveIcon />
                        <Trans i18nKey={saveUpdateKey} />
                    </Button>
                </div>
            )}

            {voteResult && (
                <TalkVoteTextResult
                    result={voteResult}
                    voteItem={voteItem}
                    chipColors={chipColors}
                    currentUserVotes={currentUserVotes}
                />
            )}
        </GridItem>
    )
}
