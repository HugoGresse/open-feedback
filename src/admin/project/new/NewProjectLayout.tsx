import Grid from '@mui/material/Grid'
import CloseIcon from '@mui/icons-material/Close'
import Typography from '@mui/material/Typography'
import IconButton from '@mui/material/IconButton'
import { styled } from '@mui/material/styles'
import type { ReactNode } from 'react'

const Container = styled(Grid)(({ theme }) => ({
    padding: theme.spacing(7),
    [theme.breakpoints.down('xl')]: {
        padding: theme.spacing(4),
    },
}))

const Title = styled(Grid)({
    textAlign: 'right',
})

// The font sizes are under `&&`: the admin theme uses responsiveFontSizes,
// whose h2/h3 font sizes are in media queries, which come after this
// component's own declarations in the emotion class and would override them.
const NewProjectTitle = styled(Typography)({
    marginTop: 8,
    '&&': {
        fontSize: 32,
    },
})

const StepName = styled(Typography)(({ theme }) => ({
    '&&': {
        fontSize: 44,
    },
    marginTop: theme.spacing(10),
    marginBottom: theme.spacing(3),

    [theme.breakpoints.down('xl')]: {
        marginTop: theme.spacing(5),
        marginBottom: theme.spacing(2),
    },
}))

export interface NewProjectLayoutProps {
    title: string
    stepTitle: string
    onCancel: () => void
    children?: ReactNode
}

export const NewProjectLayout = ({
    title,
    stepTitle,
    onCancel,
    children,
}: NewProjectLayoutProps) => {
    return (
        <Container container spacing={2}>
            <Title size={{ xs: 12, sm: 2 }}>
                <IconButton
                    aria-label="edit"
                    onClick={() => onCancel()}
                    size="large"
                >
                    <CloseIcon />
                </IconButton>
            </Title>

            <Grid size={{ xs: 12, sm: 10 }}>
                <NewProjectTitle variant="h2">{stepTitle}</NewProjectTitle>

                <StepName variant="h3">{title}</StepName>

                {children}
            </Grid>
        </Container>
    )
}
