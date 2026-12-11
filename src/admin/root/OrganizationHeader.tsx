import Grid from '@mui/material/Grid'
import Typography from '@mui/material/Typography'
import { HEX_COLORS } from '../../constants/colors'
import { OFButton } from '../baseComponents/button/OFButton.tsx'
import { useTranslation } from 'react-i18next'
import { Box, useTheme } from '@mui/material'
import EditIcon from '@mui/icons-material/Edit'
import { Link } from 'react-router-dom'
import { ROUTE_ADMIN, ROUTE_ORGANIZATION_SEGMENT } from '../RoutingMap'

interface OrganizationHeaderProps {
    title: string
    isOrganization?: boolean
    organizationId?: string | null
}

export const OrganizationHeader = ({
    title,
    isOrganization = false,
    organizationId = null,
}: OrganizationHeaderProps) => {
    const { t } = useTranslation()
    const theme = useTheme()

    return (
        <>
            <Grid
                size={12}
                component="li"
                sx={{ marginTop: isOrganization ? 4 : 10 }}
            >
                <Grid container>
                    <Grid size={{ xs: 12, md: isOrganization ? 8 : 12 }}>
                        <Typography
                            variant="h2"
                            component="h1"
                            sx={{
                                color: isOrganization
                                    ? theme.palette.secondary.main
                                    : HEX_COLORS.WHITE,
                            }}
                        >
                            {title}
                        </Typography>
                    </Grid>
                    {isOrganization && (
                        <Grid
                            size={{ xs: 12, md: 4 }}
                            component={Box}
                            sx={{
                                display: 'flex',
                                alignSelf: 'center',
                                justifyContent: 'flex-end',
                            }}
                        >
                            <Link
                                to={`${ROUTE_ADMIN}${ROUTE_ORGANIZATION_SEGMENT}/${organizationId}`}
                                title={`${t('organization.edit')} ${title}`}
                            >
                                <OFButton
                                    color="secondary"
                                    startIcon={<EditIcon />}
                                >
                                    {t('organization.edit')}
                                </OFButton>
                            </Link>
                        </Grid>
                    )}
                </Grid>
            </Grid>
        </>
    )
}
