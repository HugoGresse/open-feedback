import { LoaderMatchParent } from '../../../../baseComponents/customComponent/LoaderMatchParent.tsx'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'
import { styled } from '@mui/material/styles'
import type { ReactNode } from 'react'
import { Box } from '@mui/material'
import Grid from '@mui/material/Grid'

const Container = styled(Card)(({ theme }) => ({
    marginBottom: 0,
    position: 'relative',
    [theme.breakpoints.up('sm')]: {
        minHeight: 400,
    },
}))

const Content = styled(CardContent)({
    '&:last-child': {
        paddingBottom: 16,
    },
})

const Header = styled(Grid)({
    marginBottom: 10,
})

const Icon = styled('span')({
    position: 'relative',
    top: 5,
    right: 5,
    paddingLeft: 1,
})

export interface DashboardCardProps {
    title: string
    titleIcon: ReactNode
    rightChildren?: ReactNode
    children?: ReactNode
}

export const DashboardCard = ({
    title,
    titleIcon,
    rightChildren,
    children,
}: DashboardCardProps) => {
    if (!children) {
        return <LoaderMatchParent />
    }

    return (
        <Container>
            <Content>
                <Header container justifyContent="space-between">
                    <Grid item xs={12} sm={6}>
                        <Typography component="h3" gutterBottom>
                            <Icon>{titleIcon}</Icon>
                            {title}
                        </Typography>
                    </Grid>
                    <Grid item xs={12} sm={6} component={Box} textAlign="right">
                        {rightChildren && <div>{rightChildren}</div>}
                    </Grid>
                </Header>
                {children}
            </Content>
        </Container>
    )
}
