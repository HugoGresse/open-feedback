import Grid from '@mui/material/Grid'
import CloseIcon from '@mui/icons-material/Close'
import Typography from '@mui/material/Typography'
import IconButton from '@mui/material/IconButton'
import { useTranslation } from 'react-i18next'
import { styled } from '@mui/material/styles'
import { type ReactNode, useEffect, useRef } from 'react'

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
const NewProjectTitle = styled(Typography)<{ component: 'h1' }>({
    marginTop: 8,
    '&&': {
        fontSize: 32,
    },
})

const StepName = styled(Typography)<{ component: 'h2' }>(({ theme }) => ({
    '&&': {
        fontSize: 44,
    },
    marginTop: theme.spacing(10),
    marginBottom: theme.spacing(3),
    '&:focus': {
        outline: 'none',
    },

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
    const { t } = useTranslation()
    const stepNameRef = useRef<HTMLHeadingElement>(null)

    // The button that led to this step is gone, with the focus
    useEffect(() => {
        if (document.activeElement === document.body) {
            stepNameRef.current?.focus()
        }
    }, [])

    return (
        <Container container spacing={2}>
            <Title size={{ xs: 12, sm: 2 }}>
                <IconButton
                    aria-label={t('common.close')}
                    onClick={() => onCancel()}
                    size="large"
                >
                    <CloseIcon />
                </IconButton>
            </Title>

            <Grid size={{ xs: 12, sm: 10 }}>
                <NewProjectTitle variant="h2" component="h1">
                    {stepTitle}
                </NewProjectTitle>

                <StepName
                    ref={stepNameRef}
                    tabIndex={-1}
                    variant="h3"
                    component="h2"
                >
                    {title}
                </StepName>

                {children}
            </Grid>
        </Container>
    )
}
