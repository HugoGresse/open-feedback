import type { SyntheticEvent } from 'react'
import CloseIcon from '@mui/icons-material/Close'
import ErrorIcon from '@mui/icons-material/Error'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import {
    getCurrentNotificationSelector,
    isNotificationOpenSelector,
} from './notificationSelectors'
import {
    processNotificationQueue,
    setOpenNotification,
} from './notifcationActions'
import { useTranslation } from 'react-i18next'
import {
    Snackbar,
    type SnackbarCloseReason,
    SnackbarContent,
} from '@mui/material'
import IconButton from '@mui/material/IconButton'
import { styled, type Theme } from '@mui/material/styles'
import { useAppDispatch, useAppSelector } from '../../store'
import type { NotificationType } from './notificationActionTypes'
import { HEX_COLORS } from '../../constants/colors'

const iconStyles = ({ theme }: { theme: Theme }) => ({
    fontSize: 20,
    opacity: 0.9,
    marginRight: theme.spacing(1),
})

const variantIcon = {
    success: styled(CheckCircleIcon)(iconStyles),
    error: styled(ErrorIcon)(iconStyles),
}

const contentBackgroundColor = {
    success: () => HEX_COLORS.SUCCESS,
    error: (theme: Theme) => theme.palette.error.dark,
} satisfies Record<NotificationType, (theme: Theme) => string>

const NotificationContent = styled(SnackbarContent, {
    shouldForwardProp: (prop) => prop !== 'notificationType',
})<{ notificationType?: NotificationType }>(({ theme, notificationType }) =>
    notificationType
        ? { backgroundColor: contentBackgroundColor[notificationType](theme) }
        : {}
)

const StyledCloseIcon = styled(CloseIcon)({
    fontSize: 20,
    opacity: 0.9,
})

const Message = styled('span')({
    display: 'flex',
    alignItems: 'center',
})

export const Notifications = () => {
    const notification = useAppSelector(getCurrentNotificationSelector)
    const isOpen = useAppSelector(isNotificationOpenSelector)
    const dispatch = useAppDispatch()
    const { t } = useTranslation()

    const handleClose = (
        _event: Event | SyntheticEvent,
        reason?: SnackbarCloseReason
    ) => {
        if (reason === 'clickaway') {
            return
        }
        dispatch(setOpenNotification(false))
    }

    const handleExited = () => {
        dispatch(processNotificationQueue())
    }

    const getMessage = () => {
        if (!notification) {
            return undefined
        }
        if (notification.i18nkey) {
            return (
                t(notification.i18nkey) +
                (notification.message ? notification.message : '')
            )
        }
        if (notification.message) {
            const Icon = variantIcon[notification.type]
            return (
                <Message id="client-snackbar">
                    {' '}
                    <Icon /> {notification.message}{' '}
                </Message>
            )
        }
    }

    return (
        <Snackbar
            key={notification ? notification.key : undefined}
            anchorOrigin={{
                vertical: 'bottom',
                horizontal: 'right',
            }}
            open={isOpen}
            autoHideDuration={4000}
            onClose={handleClose}
            slotProps={{
                transition: {
                    onExited: handleExited,
                },
            }}
        >
            <NotificationContent
                notificationType={notification?.type}
                aria-describedby="client-snackbar"
                message={getMessage()}
                action={[
                    <IconButton
                        key="close"
                        aria-label={t('common.close')}
                        color="inherit"
                        onClick={handleClose}
                        size="large"
                    >
                        <StyledCloseIcon />
                    </IconButton>,
                ]}
            />
        </Snackbar>
    )
}
