import { useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '../../../store'
import {
    getBooleanCountByUser,
    getCommentCountByUser,
    getTotalCommentsSelector,
    getTotalVoterCountSelector,
    getTotalVoteCountSelector,
} from './dashboardSelectors'
import WhatshotIcon from '@mui/icons-material/WhatshotOutlined'
import { DashboardCard } from './utils/DashboardCard.tsx'
import Grid from '@mui/material/Grid'
import Typography from '@mui/material/Typography'
import { styled } from '@mui/material/styles'
import { HEX_COLORS } from '../../../constants/colors'
import { getVoteItems } from '../settings/votingForm/votingFormActions.tsx'
import { NoData } from './utils/NoData.tsx'
import { VoteSummaryDate } from './utils/VoteSummaryDate.tsx'
import { VoteSummaryLoader } from './utils/VoteSummaryLoader.tsx'
import { useTranslation } from 'react-i18next'
import { TranslatedTypography } from '../../baseComponents/TranslatedTypography.tsx'
import { getSelectedProjectIdSelector } from '../core/projectSelectors'
import { ExportButton } from './export/ExportButton.tsx'

const Count = styled(Typography)({
    color: HEX_COLORS.ADMIN_PRIMARY,
    fontSize: 40,
    fontWeight: 'bold',
})

export const Highlights = () => {
    const projectId = useAppSelector(getSelectedProjectIdSelector)
    const voterCount = useAppSelector(getTotalVoterCountSelector)
    const voteCount = useAppSelector(getTotalVoteCountSelector)
    const commentCount = useAppSelector(getTotalCommentsSelector)
    const voteCountByUser = useAppSelector(getBooleanCountByUser)
    const commentCountByUser = useAppSelector(getCommentCountByUser)
    const { t } = useTranslation()

    const dispatch = useAppDispatch()

    useEffect(() => {
        dispatch(getVoteItems())
    }, [dispatch, projectId])

    return (
        <DashboardCard
            title={t('dashboard.highlights')}
            titleIcon={<WhatshotIcon />}
            rightChildren={<ExportButton />}
        >
            <VoteSummaryLoader withRetry>
                <NoData
                    datas={[
                        voterCount,
                        voteCount,
                        commentCount,
                        voteCountByUser,
                        commentCountByUser,
                    ]}
                >
                    <Grid container spacing={2}>
                        <Grid size={12}>
                            <TranslatedTypography
                                variant="body1"
                                i18nKey="dashboard.totalVoters"
                            />
                            <Count variant="body1">{voterCount}</Count>
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6 }}>
                            <TranslatedTypography
                                variant="body1"
                                i18nKey="dashboard.votes"
                            />
                            <Count variant="body1">{voteCount}</Count>
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6 }}>
                            <TranslatedTypography
                                variant="body1"
                                i18nKey="dashboard.comments"
                            />
                            <Count variant="body1">{commentCount}</Count>
                        </Grid>

                        <Grid size={{ xs: 12, sm: 6 }}>
                            <TranslatedTypography
                                variant="body1"
                                i18nKey="dashboard.votesPerUser"
                            />
                            <Count variant="body1">{voteCountByUser}</Count>
                        </Grid>

                        <Grid size={{ xs: 12, sm: 6 }}>
                            <TranslatedTypography
                                variant="body1"
                                i18nKey="dashboard.commentsPerUser"
                            />
                            <Count variant="body1">{commentCountByUser}</Count>
                        </Grid>
                    </Grid>
                </NoData>
                <VoteSummaryDate />
            </VoteSummaryLoader>
        </DashboardCard>
    )
}
