import { type RefObject, useEffect } from 'react'
import ScheduleIcon from '@mui/icons-material/Schedule'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import RemoveButton from '@mui/icons-material/RemoveCircle'
import IconButton from '@mui/material/IconButton'
import Grid from '@mui/material/Grid'
import { styled } from '@mui/material/styles'
import { OFListItem } from '../baseComponents/layouts/OFListItem.tsx'
import { Box } from '@mui/material'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { HEX_COLORS } from '../../constants/colors'
import { TranslatedTypography } from '../baseComponents/TranslatedTypography.tsx'
import { DateTime } from 'luxon'
import type { Invite, Timestamp } from '../../core/models'
import { prepareFocusAfterRemoval } from '../utils/focusAfterRemoval'

const iconStyle = {
    width: 40,
    height: 40,
    paddingRight: 12,
}

const AcceptedIcon = styled(CheckCircleIcon)(iconStyle)

const PendingIcon = styled(ScheduleIcon)(iconStyle)

const Cell = styled(Grid)(({ theme }) => ({
    paddingRight: 12,
    [theme.breakpoints.down('xl')]: {
        paddingTop: 12,
    },
}))

const ButtonCell = styled(Grid)({
    textAlign: 'right',
})

const dateFormat = Object.assign({}, DateTime.DATE_SHORT, {
    weekday: 'long',
    hour: 'numeric',
    minute: '2-digit',
})

/** How long an accepted invite stays listed, shown as accepted. */
const ACCEPTED_INVITE_DISPLAY_MS = 4000

export interface UserInviteItemProps {
    invite: Invite
    cancelInvite: (inviteId: string) => Promise<unknown>
    /** Takes the focus once the last invite is canceled. */
    emptyListFocusRef: RefObject<HTMLElement | null>
    onAcceptedShown: (inviteId: string) => void
}

export const UserInviteItem = ({
    invite,
    cancelInvite,
    emptyListFocusRef,
    onAcceptedShown,
}: UserInviteItemProps) => {
    const { t } = useTranslation()
    const isAccepted = invite.status === 'completed'

    useEffect(() => {
        if (!isAccepted) {
            return
        }
        const timeout = setTimeout(
            () => onAcceptedShown(invite.id),
            ACCEPTED_INVITE_DISPLAY_MS
        )
        return () => clearTimeout(timeout)
    }, [isAccepted, invite.id, onAcceptedShown])

    const inviteStatus = invite.status
        ? t(`users.invite.${invite.status}`)
        : t('users.invite.default')

    return (
        <OFListItem>
            <Cell size={{ xs: 12, sm: 7 }}>
                <Box sx={{ display: 'flex' }}>
                    {isAccepted ? (
                        <AcceptedIcon color="success" />
                    ) : (
                        <PendingIcon />
                    )}
                    <Box>
                        <Typography>{invite.destinationUserInfo}</Typography>
                        <Typography style={{ color: HEX_COLORS.GRAY }}>
                            {t('users.invitation')} <b>{inviteStatus}</b>{' '}
                            {t('users.on')}{' '}
                            {DateTime.fromJSDate(
                                // Read from Firestore or set with Timestamp.now()
                                (invite.updatedAt as Timestamp).toDate()
                            ).toLocaleString(dateFormat)}
                        </Typography>
                    </Box>
                </Box>
            </Cell>
            <Cell size={{ xs: 12, sm: 3 }}>
                {'role' in invite && invite.role ? (
                    <Typography>{t(`users.${invite.role}`)}</Typography>
                ) : (
                    <TranslatedTypography i18nKey="users.Member" />
                )}
            </Cell>
            <ButtonCell size={{ xs: 12, sm: 2 }}>
                {!isAccepted && (
                    <IconButton
                        aria-label={t('users.cancelInvite', {
                            name: invite.destinationUserInfo,
                        })}
                        onClick={async (event) => {
                            const moveFocus = prepareFocusAfterRemoval(
                                event.currentTarget,
                                emptyListFocusRef
                            )
                            await cancelInvite(invite.id)
                            moveFocus()
                        }}
                        size="large"
                    >
                        <RemoveButton />
                    </IconButton>
                )}
            </ButtonCell>
        </OFListItem>
    )
}
