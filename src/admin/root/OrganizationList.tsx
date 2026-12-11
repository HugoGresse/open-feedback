import { styled } from '@mui/material/styles'
import { useAppSelector } from '../../store'
import {
    getSortedProjectsByOrganizationIdsSelector,
    isProjectsLoadedSelector,
} from '../project/core/projectSelectors'
import Paper from '@mui/material/Paper'
import { LoaderMatchParent } from '../../baseComponents/customComponent/LoaderMatchParent.tsx'
import { OrganizationListItem } from './OrganizationListItem.tsx'
import { NO_ORGANIZATION_FAKE_ID } from '../organization/core/organizationConstants'
import { useTranslation } from 'react-i18next'
import { isOrganizationsLoadedSelector } from '../organization/core/organizationSelectors'
import { OrganizationHeader } from './OrganizationHeader.tsx'
import Grid from '@mui/material/Grid'
import { OFButton } from '../baseComponents/button/OFButton.tsx'
import AddIcon from '@mui/icons-material/Add'

const LoaderContainer = styled(Paper)(({ theme }) => ({
    margin: theme.spacing(2),
    // Not a grid item of RootContentLayout: Grid v1 drew it 24px left of the
    // items and without the gap above it
    marginTop: `calc(${theme.spacing(2)} - 24px)`,
    marginLeft: `calc(${theme.spacing(2)} - 24px)`,
    padding: theme.spacing(2, 2),
}))

const NewOrganizationButton = styled(OFButton)({
    marginTop: 32,
    marginBottom: 32,
})

interface OrganizationListProps {
    onNewEventClick: (organizationId: string) => void
    onNewOrganizationClick: () => void
}

export const OrganizationList = ({
    onNewEventClick,
    onNewOrganizationClick,
}: OrganizationListProps) => {
    const projectsByOrganizations = useAppSelector(
        getSortedProjectsByOrganizationIdsSelector
    )
    const isProjectsLoaded = useAppSelector(isProjectsLoadedSelector)
    const isOrganizationsLoaded = useAppSelector(isOrganizationsLoadedSelector)
    const { t } = useTranslation()

    const organizationIds = Object.keys(projectsByOrganizations)

    if (!isProjectsLoaded || !isOrganizationsLoaded) {
        return (
            <>
                <OrganizationHeader title={t('root.loading')} />
                <LoaderContainer>
                    <LoaderMatchParent height="50" />
                </LoaderContainer>
            </>
        )
    }

    return (
        <>
            {organizationIds.map((id) => (
                <OrganizationListItem
                    key={id}
                    organizationId={id}
                    organizationName={
                        id === NO_ORGANIZATION_FAKE_ID
                            ? t('root.organization.noOrganizationName')
                            : (projectsByOrganizations[id].name ?? '')
                    }
                    projects={projectsByOrganizations[id].projects}
                    onNewEventClick={onNewEventClick}
                />
            ))}

            <Grid size={12} key="new-org" component="li">
                <NewOrganizationButton
                    onClick={onNewOrganizationClick}
                    color="secondary"
                    startIcon={<AddIcon />}
                >
                    {t('organization.new')}
                </NewOrganizationButton>
            </Grid>
        </>
    )
}
