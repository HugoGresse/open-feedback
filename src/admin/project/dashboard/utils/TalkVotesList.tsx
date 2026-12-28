import { useTranslation } from 'react-i18next'
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { LoaderMatchParent } from '../../../../baseComponents/customComponent/LoaderMatchParent.tsx'
import { DashboardCard } from './DashboardCard.tsx'
import { NoData } from './NoData.tsx'
import Grid from '@mui/material/Grid'
import { HEX_COLORS } from '../../../../constants/colors'
import { OFButton } from '../../../baseComponents/button/OFButton.tsx'
import Typography from '@mui/material/Typography'
import ArrowLeftIcon from '@mui/icons-material/KeyboardArrowLeft'
import ArrowRightIcon from '@mui/icons-material/KeyboardArrowRight'
import { styled, type SxProps, type Theme } from '@mui/material/styles'
import type { ReactNode } from 'react'
import type { TalkWithVotes } from '../dashboardSelectors'

const titleSx: SxProps<Theme> = {
    padding: 0,
    color: 'black',
    '&:hover': {
        color: HEX_COLORS.DARK_RED_ORANGE,
    },
    '& span': {
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        display: '-webkit-box',
        WebkitLineClamp: 4,
        WebkitBoxOrient: 'vertical',
    },
}

const countSx: SxProps<Theme> = {
    color: HEX_COLORS.ADMIN_PRIMARY,
    textAlign: 'right',
    fontSize: '16px',
    fontWeight: 'bold',
    '&:hover': {
        color: HEX_COLORS.DARK_RED_ORANGE,
    },
}

const Speakers = styled('div')({
    color: HEX_COLORS.GRAY,
})

export interface TalkVotesListProps<T extends TalkWithVotes> {
    dataArray: T[]
    projectId: string | null
    loading: boolean
    title: string
    /** What the figures of the talks are. */
    description?: string
    titleIcon: ReactNode
    dinoStartDelay?: number
    renderCount: (talk: T) => ReactNode
    /** Columns of the count, out of 12. */
    countSize?: number
}

const previewCount = 5
export const TalkVotesList = <T extends TalkWithVotes>({
    dataArray,
    projectId,
    loading,
    title,
    description,
    titleIcon,
    dinoStartDelay,
    renderCount,
    countSize = 2,
}: TalkVotesListProps<T>) => {
    const { t } = useTranslation()
    const [selectedIndex, setIndex] = useState(0)
    const previousRef = useRef<HTMLButtonElement>(null)
    const nextRef = useRef<HTMLButtonElement>(null)

    if (loading) {
        return <LoaderMatchParent />
    }

    const counts = (dataArray && dataArray.length) || 0
    const items =
        dataArray &&
        dataArray.slice(
            selectedIndex * previewCount,
            selectedIndex * previewCount + previewCount
        )
    const hasMore =
        dataArray &&
        dataArray.slice((selectedIndex + 1) * previewCount).length > 0
    const numberOfPages = Math.ceil(counts / previewCount)

    // The first page has no previous button and the last one no next button:
    // the other one takes the focus of the button that is gone
    const goToPage = (index: number) => {
        flushSync(() => setIndex(index))
        if (index === 0) {
            nextRef.current?.focus()
        } else if (index === numberOfPages - 1) {
            previousRef.current?.focus()
        }
    }

    return (
        <DashboardCard
            title={title}
            titleIcon={titleIcon}
            rightChildren={
                <Typography variant="body1">
                    <OFButton
                        style={{
                            design: 'text',
                            minWidth: '20px',
                            marginTop: -2,
                            display:
                                selectedIndex === 0 ? 'none' : 'inline-flex',
                        }}
                        ref={previousRef}
                        aria-label={t('dashboard.previousPage')}
                        onClick={() => goToPage(selectedIndex - 1)}
                    >
                        <ArrowLeftIcon />
                    </OFButton>
                    {numberOfPages > 1 && (
                        <span>
                            {selectedIndex + 1}/{numberOfPages}
                        </span>
                    )}
                    <OFButton
                        style={{
                            design: 'text',
                            minWidth: '20px',
                            marginTop: -2,
                            display: hasMore ? 'inline-flex' : 'none',
                        }}
                        ref={nextRef}
                        aria-label={t('dashboard.nextPage')}
                        onClick={() => goToPage(selectedIndex + 1)}
                    >
                        <ArrowRightIcon />
                    </OFButton>
                </Typography>
            }
        >
            <NoData datas={dataArray} dinoStartDelay={dinoStartDelay}>
                {description && (
                    <Typography
                        variant="body2"
                        color="textSecondary"
                        sx={{ marginBottom: 2 }}
                    >
                        {description}
                    </Typography>
                )}
                <Grid container spacing={2} component="ul">
                    {items.map((row) =>
                        getItem(row, projectId, renderCount(row), countSize)
                    )}
                </Grid>
            </NoData>
        </DashboardCard>
    )
}

const getItem = (
    voteWithTalk: TalkWithVotes,
    projectId: string | null,
    count: ReactNode,
    countSize: number
) => {
    return (
        <Grid size={12} component="li" key={voteWithTalk.talkId}>
            <Grid container>
                <Grid
                    size={12 - countSize}
                    sx={titleSx}
                    component="a"
                    target="_blank"
                    href={`/${projectId}/${voteWithTalk.date}/${voteWithTalk.talkId}`}
                >
                    <span>{voteWithTalk.title}</span>
                    <Speakers>
                        {voteWithTalk.speakers
                            .map((speaker) => speaker && speaker.name)
                            .join(', ')}
                    </Speakers>
                </Grid>
                <Grid
                    size={countSize}
                    component="a"
                    target="_blank"
                    href={`/${projectId}/${voteWithTalk.date}/${voteWithTalk.talkId}`}
                    sx={countSx}
                >
                    {count}
                </Grid>
            </Grid>
        </Grid>
    )
}
