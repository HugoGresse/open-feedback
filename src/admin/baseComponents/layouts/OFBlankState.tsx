import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

export interface OFBlankStateProps {
    title: ReactNode
    description?: ReactNode
    /** The actions, out of the text screen readers announce. */
    children?: ReactNode
}

export const OFBlankState = ({
    title,
    description,
    children,
}: OFBlankStateProps) => (
    <Box sx={{ textAlign: 'center', padding: '40px 20px 60px' }}>
        <Box role="status" sx={{ maxWidth: 560, margin: '0 auto' }}>
            <Typography
                variant="h6"
                component="h3"
                sx={{ overflowWrap: 'anywhere' }}
            >
                {title}
            </Typography>
            {description && (
                <Typography color="textSecondary" sx={{ marginTop: 1 }}>
                    {description}
                </Typography>
            )}
        </Box>
        {children && <Box sx={{ marginTop: 3 }}>{children}</Box>}
    </Box>
)
