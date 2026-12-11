import Grid from '@mui/material/Grid'
import Container from '@mui/material/Container'
import { OrganizationHeader } from './OrganizationHeader.tsx'
import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'
import { styled } from '@mui/material/styles'

const ContentContainer = styled(Container)(({ theme }) => ({
    paddingBottom: theme.spacing(2),
}))

interface RootContentLayoutProps {
    isUserValid: boolean
    children?: ReactNode
}

export const RootContentLayout = ({
    isUserValid,
    children,
}: RootContentLayoutProps) => {
    const { t } = useTranslation()

    return (
        <ContentContainer maxWidth="md" fixed>
            <Grid container spacing={3} component="ul">
                {!isUserValid && (
                    <OrganizationHeader title={t('root.userNotVerified')} />
                )}
                {children}
            </Grid>
        </ContentContainer>
    )
}
