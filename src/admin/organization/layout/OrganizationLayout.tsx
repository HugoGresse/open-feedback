import type { ReactNode } from 'react'
import { styled } from '@mui/material/styles'
import { HEX_COLORS } from '../../../constants/colors'
import Container from '@mui/material/Container'
import { getSelectedOrganizationSelector } from '../core/organizationSelectors'
import { OrganizationHeader } from './OrganizationHeader.tsx'
import { Helmet } from 'react-helmet-async'
import { OrganizationTabs } from './OrganizationTabs.tsx'
import { Box } from '@mui/material'
import { OrganizationWriteInfo } from './OrganizationWriteInfo.tsx'
import { useAppSelector } from '../../../store'

const LayoutContainer = styled(Container)(({ theme }) => ({
    background: HEX_COLORS.ADMIN_BACKGROUND_LIGHT,
    minHeight: 'calc(100vh - 50px)',
    // Not `hidden`: nothing sticky would stay on screen
    overflow: 'clip',
    paddingTop: theme.spacing(2),
    paddingBottom: theme.spacing(2),
}))

const Content = styled('div')(({ theme }) => ({
    marginTop: theme.spacing(1),
}))

export interface OrganizationLayoutProps {
    children?: ReactNode
    onClose: () => void
    baseUrl: string
}

export const OrganizationLayout = ({
    children,
    onClose,
    baseUrl,
}: OrganizationLayoutProps) => {
    const selectedOrganization = useAppSelector(getSelectedOrganizationSelector)
    // Rendered by <Organization> only once the organization is loaded.
    const orgName = selectedOrganization?.name || ''

    return (
        <Box>
            <Helmet>
                <title>{orgName} - Admin</title>
            </Helmet>
            <LayoutContainer>
                <OrganizationHeader
                    organizationName={orgName}
                    onClose={onClose}
                />
                <OrganizationWriteInfo />
                <OrganizationTabs baseUrl={baseUrl} />
                <Content>{children}</Content>
            </LayoutContainer>
        </Box>
    )
}
