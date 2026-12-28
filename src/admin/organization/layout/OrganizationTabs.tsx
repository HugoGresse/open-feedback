import type { ReactNode } from 'react'
import { Tab, Tabs } from '@mui/material'
import { tabsClasses } from '@mui/material/Tabs'
import { styled } from '@mui/material/styles'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import { Link, useRoute } from 'wouter'
import {
    ORGANIZATION_ROUTES,
    ROUTE_ADMIN,
    ROUTE_ORGANIZATION_SEGMENT,
} from '../../RoutingMap'

// The tabs are links: one panel holds the page of the selected one
const TAB_PANEL_ID = 'organization-tabpanel'

function a11yProps(index: number) {
    return {
        id: `tab-${index}`,
        'aria-controls': TAB_PANEL_ID,
    }
}

const OFTabs = styled(Tabs)(({ theme }) => ({
    borderBottom: '1px solid #e0e0e0',
    [`& .${tabsClasses.indicator}`]: {
        backgroundColor: theme.palette.primary.main,
    },
}))

export interface OrganizationTabsProps {
    baseUrl: string
    /** The page of the selected tab. */
    children?: ReactNode
}

export const OrganizationTabs = ({
    baseUrl,
    children,
}: OrganizationTabsProps) => {
    const { t } = useTranslation()

    const userPath = `${baseUrl}${ORGANIZATION_ROUTES.users.url}`
    const votingFormPath = `${baseUrl}${ORGANIZATION_ROUTES.votingForm.url}`
    const themePath = `${baseUrl}${ORGANIZATION_ROUTES.theme.url}`
    const integrationPath = `${baseUrl}${ORGANIZATION_ROUTES.integration.url}`

    // The organization id goes in as a param, not in the pattern
    const route = `${ROUTE_ADMIN}${ROUTE_ORGANIZATION_SEGMENT}/:organizationId`
    const [matchUsers] = useRoute(`${route}${ORGANIZATION_ROUTES.users.url}`)
    const [matchVotingForm] = useRoute(
        `${route}${ORGANIZATION_ROUTES.votingForm.url}`
    )
    const [matchTheme] = useRoute(`${route}${ORGANIZATION_ROUTES.theme.url}`)
    const [matchIntegration] = useRoute(
        `${route}${ORGANIZATION_ROUTES.integration.url}`
    )

    const selectedTab = matchUsers
        ? 0
        : matchVotingForm
          ? 1
          : matchTheme
            ? 2
            : matchIntegration
              ? 3
              : 0

    return (
        <>
            <Box sx={{ marginTop: 2 }}>
                <OFTabs value={selectedTab} aria-label={t('organization.tabs')}>
                    <Tab
                        label={t('rooting.settingUsers')}
                        {...a11yProps(0)}
                        component={Link}
                        to={userPath}
                    />
                    <Tab
                        label={t('rooting.settingVotingform')}
                        {...a11yProps(1)}
                        component={Link}
                        to={votingFormPath}
                    />
                    <Tab
                        label={t('organization.tabTheme')}
                        {...a11yProps(2)}
                        component={Link}
                        to={themePath}
                    />
                    <Tab
                        label={t('rooting.settingIntegration')}
                        {...a11yProps(3)}
                        component={Link}
                        to={integrationPath}
                    />
                </OFTabs>
            </Box>
            <Box
                id={TAB_PANEL_ID}
                role="tabpanel"
                aria-labelledby={`tab-${selectedTab}`}
                sx={{ marginTop: 1 }}
            >
                {children}
            </Box>
        </>
    )
}
