import Paper from '@mui/material/Paper'
import { emphasize } from '@mui/material'
import type { ReactNode } from 'react'
import { VoteButtonBackground } from './VoteButtonBackground.tsx'

interface VoteButtonProps {
    isSelected: boolean
    chipColors?: string[]
    onClick: () => void
    count?: number
    children?: ReactNode
    className?: string
}

export const VoteButton = ({
    isSelected,
    chipColors,
    onClick,
    count,
    children,
    className,
}: VoteButtonProps) => {
    return (
        <Paper
            elevation={1}
            className={className}
            sx={(theme) => ({
                padding: theme.spacing(2),
                textAlign: 'center',
                fontSize: '17px',
                borderRadius: '0',
                color: theme.palette.text.secondary,
                boxShadow: isSelected
                    ? 'inset 0 0 0 5px ' + theme.palette.paperVoteBorder
                    : 'inset 0 0 0 1px ' + theme.palette.paperVoteBorder,
                height: '100px',
                width: '100%',
                boxSizing: 'border-box',
                border: '0',
                backgroundColor: 'transparent',
                '&:hover': {
                    backgroundColor: emphasize(
                        theme.palette.background.paper,
                        0.07
                    ),
                    cursor: 'pointer',
                },
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                transition: 'all 200ms ease-out',
            })}
            onClick={onClick}
            component="button"
            type="button"
        >
            {children}
            <VoteButtonBackground colors={chipColors} count={count} />
        </Paper>
    )
}
