import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import CloseIcon from '@mui/icons-material/Close'
import SnackbarMaterial from '@mui/material/Snackbar'
import type { ReactNode } from 'react'

interface SnackbarProps {
    text: ReactNode
    actionText?: ReactNode
    actionCallback?: () => void
    closeCallback?: () => void
}

export const Snackbar = ({
    text,
    actionText,
    actionCallback,
    closeCallback,
}: SnackbarProps) => {
    return (
        <SnackbarMaterial
            anchorOrigin={{
                vertical: 'bottom',
                horizontal: 'left',
            }}
            open={true}
            autoHideDuration={6000}
            onClose={closeCallback}
            slotProps={{
                content: {
                    'aria-describedby': 'message-id',
                },
            }}
            message={<span id="message-id">{text}</span>}
            action={
                actionText && [
                    <Button
                        key="undo"
                        color="secondary"
                        size="small"
                        onClick={actionCallback}
                    >
                        {actionText}
                    </Button>,
                    <IconButton
                        key="close"
                        aria-label="Close"
                        color="inherit"
                        sx={{ padding: 1 }}
                        onClick={closeCallback}
                        size="large"
                    >
                        <CloseIcon />
                    </IconButton>,
                ]
            }
        />
    )
}
