import { type FormEvent, type ReactNode, useId } from 'react'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'

export const SignInCard = ({
    title,
    children,
    actions,
    onSubmit,
}: {
    title: string
    children: ReactNode
    actions: ReactNode
    onSubmit: () => void
}) => {
    const titleId = useId()
    return (
        <Paper
            aria-labelledby={titleId}
            component="form"
            noValidate
            elevation={2}
            onSubmit={(event: FormEvent) => {
                event.preventDefault()
                onSubmit()
            }}
            sx={{
                width: '100%',
                maxWidth: 360,
                mx: 'auto',
                p: 3,
                boxSizing: 'border-box',
                textAlign: 'left',
                backgroundColor: '#fff',
                color: 'rgba(0, 0, 0, 0.87)',
            }}
        >
            <Typography
                id={titleId}
                component="h1"
                sx={{ fontSize: 20, fontWeight: 500, mb: 2 }}
            >
                {title}
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {children}
            </Box>
            <Box
                sx={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    gap: 1,
                    mt: 3,
                }}
            >
                {actions}
            </Box>
        </Paper>
    )
}
