import { LoaderMatchParent } from '../../../../baseComponents/customComponent/LoaderMatchParent.tsx'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'
import { styled } from '@mui/material/styles'
import type { ReactNode } from 'react'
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
                <Header container sx={{ justifyContent: 'space-between' }}>
                    <Grid
                        size={{ xs: 12, sm: 'grow' }}
                        // Narrower than this, the right side goes below
                        sx={{ flexBasis: { sm: 140 } }}
                    >
                        <Typography component="h2" gutterBottom>
                            <Icon>{titleIcon}</Icon>
                            {title}
                        </Typography>
                    </Grid>
                    <Grid
                        size={{ xs: 12, sm: 'auto' }}
                        sx={{ textAlign: 'right', marginLeft: 'auto' }}
                    >
                        {rightChildren && <div>{rightChildren}</div>}
                    </Grid>
                </Header>
                {children}
            </Content>
        </Container>
    )
}
