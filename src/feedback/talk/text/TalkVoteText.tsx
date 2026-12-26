import { type ChangeEvent, useEffect, useState } from 'react'
import { emphasize, styled, type SxProps, type Theme } from '@mui/material'
import Grid from '@mui/material/Grid'
import SaveIcon from '@mui/icons-material/Save'
import DeleteIcon from '@mui/icons-material/Delete'
import InfoIcon from '@mui/icons-material/Info'
import Paper from '@mui/material/Paper'
import TextField from '@mui/material/TextField'
import Button from '@mui/material/Button'
import { TalkVoteTextResult } from './TalkVoteTextResult.tsx'
import { Trans, useTranslation } from 'react-i18next'
import {
    COMMENT_MAX_LENGTH,
    VOTE_STATUS_HIDDEN,
    VOTE_TYPE_TEXT_PLUS,
} from '../../../core/contants'
import { HEX_COLORS } from '../../../constants/colors'
import Typography from '@mui/material/Typography'
import { arePrivateCommentsSelector } from '../../project/projectSelectors'
import { useAppSelector } from '../../../store'
import type { Vote, VoteItem, VoteStatus } from '../../../core/models'
import type { OnVoteChange } from '../TalkVote.tsx'
import type { TextVoteResult } from '../core/getVoteResultSelectorSelector'

const leftIconSx: SxProps<Theme> = (theme) => ({
    marginRight: theme.spacing(1),
    fontSize: 20,
})

const ButtonContainer = styled('div')({
    marginTop: 10,
    marginBottom: 30,
    display: 'flex',
    justifyContent: 'flex-end',
})

const VoteHidden = styled('div')({
    padding: 10,
    background: HEX_COLORS.RED_ORANGE,
    color: 'white',
    margin: '16px 0',
    borderRadius: 6,
})

const VoteTextField = styled(TextField)({
    width: '100%',
    height: '100%',
    border: 'none',
    '& .MuiInput-underline:after, & .MuiInput-underline:before': {
        borderBottom: 'none !important',
    },
})

interface TalkVoteTextProps {
    /** The user votes on this vote item. */
    currentUserVotes?: Vote[]
    onVoteChange: OnVoteChange
    voteItem: VoteItem
    voteResult?: TextVoteResult[]
    chipColors?: string[]
}

interface TextVoteFormState {
    comment: string
    status: VoteStatus | null
    dataLoaded: boolean
    /** The user text vote being edited. */
    vote?: Vote | null
}

export const TalkVoteText = ({
    currentUserVotes,
    onVoteChange,
    voteItem,
    voteResult,
    chipColors,
}: TalkVoteTextProps) => {
    const { t } = useTranslation()
    const arePrivateComments = useAppSelector(arePrivateCommentsSelector)
    const [data, setData] = useState<TextVoteFormState>({
        comment: '',
        status: null,
        dataLoaded: false,
    })

    useEffect(() => {
        if (currentUserVotes && (!data.dataLoaded || !data.vote)) {
            const foundTextVote = currentUserVotes.find(
                (vote): vote is Vote & { text: string } =>
                    !!vote.text && vote.voteType !== VOTE_TYPE_TEXT_PLUS
            )
            if (foundTextVote) {
                setData({
                    dataLoaded: true,
                    comment: foundTextVote.text,
                    status: foundTextVote.status,
                    vote: foundTextVote,
                })
            }
        }
    }, [currentUserVotes, data.vote, data.dataLoaded])

    const onTextChange = (
        event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
        setData({
            ...data,
            comment: event.target.value,
        })
    }

    const onVoteDelete = () => {
        setData({
            ...data,
            comment: '',
            status: null,
            vote: null,
        })
        if (data.vote) {
            onVoteChange(voteItem, null, data.vote)
        }
    }

    const saveUpdateKey =
        currentUserVotes && data.dataLoaded ? 'comment.update' : 'comment.save'

    return (
        <Grid size={12} sx={{ margin: '-1px' }} data-testid="VoteItem">
            <Typography variant="h6" color="textPrimary" component="h3">
                {voteItem.name}
            </Typography>
            <Paper
                elevation={1}
                sx={(theme) => ({
                    overflow: 'hidden',
                    padding: `${theme.spacing(1)} ${theme.spacing(2)}`,
                    textAlign: 'center',
                    fontSize: '17px',
                    borderRadius: '0',
                    color: theme.palette.text.secondary,
                    boxShadow: 'inset 0 0 0 1px ' + theme.palette.paperBorder,
                    boxSizing: 'border-box',
                    '&:hover': {
                        backgroundColor: emphasize(
                            theme.palette.background.paper,
                            0.07
                        ),
                    },
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative',
                    transition: 'all 200ms ease-out',
                })}
            >
                <VoteTextField
                    multiline
                    fullWidth
                    variant="standard"
                    placeholder={t('comment.placeholder')}
                    onChange={onTextChange}
                    value={data.comment}
                    slotProps={{
                        htmlInput: { maxLength: COMMENT_MAX_LENGTH },
                    }}
                />
            </Paper>
            {arePrivateComments && (
                <Typography
                    variant="body2"
                    color="textSecondary"
                    sx={{ marginTop: 1 }}
                >
                    {t('comment.private')}
                </Typography>
            )}
            {data.status && data.status === VOTE_STATUS_HIDDEN && (
                <VoteHidden>
                    <InfoIcon sx={{ verticalAlign: 'text-bottom' }} />
                    <Trans i18nKey="comment.hidden" />
                </VoteHidden>
            )}

            {data.comment && (
                <ButtonContainer>
                    <Button onClick={onVoteDelete}>
                        <DeleteIcon sx={leftIconSx} />
                        <Trans i18nKey="comment.delete">Delete comment</Trans>
                    </Button>

                    <Button
                        variant="contained"
                        color="secondary"
                        sx={{
                            marginLeft: '16px',
                            backgroundColor: '#3673ff',
                            // MUI v6+ only changes a CSS variable on hover,
                            // which this background would hide
                            '&:hover': {
                                backgroundColor: 'secondary.dark',
                                '@media (hover: none)': {
                                    backgroundColor: '#3673ff',
                                },
                            },
                        }}
                        onClick={() => onVoteChange(voteItem, data.comment)}
                    >
                        <SaveIcon sx={leftIconSx} />
                        <Trans i18nKey={saveUpdateKey} />
                    </Button>
                </ButtonContainer>
            )}

            {voteResult && (
                <TalkVoteTextResult
                    result={voteResult}
                    voteItem={voteItem}
                    chipColors={chipColors}
                    currentUserVotes={currentUserVotes}
                />
            )}
        </Grid>
    )
}
