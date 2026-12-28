import { type RefObject, useEffect, useState } from 'react'
import type { User } from '../../core/models'
import RemoveButton from '@mui/icons-material/RemoveCircle'
import IconButton from '@mui/material/IconButton'
import Grid from '@mui/material/Grid'
import { styled } from '@mui/material/styles'
import {
    changeUserRole,
    getUserDetails,
    removeUser,
} from './core/actions/usersActions'
import { getFilteredUsersSelector } from './core/usersSelectors'
import { OFListItem } from '../baseComponents/layouts/OFListItem.tsx'
import { DecorativeAvatar } from '../baseComponents/DecorativeAvatar.tsx'
import { Box } from '@mui/material'
import Typography from '@mui/material/Typography'
import { UserRoleSelect } from './components/UserRoleSelect.tsx'
import { ORGANIZATION_USER_ROLE_OWNER } from '../organization/core/organizationConstants'
import { SimpleDialog } from '../baseComponents/layouts/SimpleDialog.tsx'
import { TranslatedTypography } from '../baseComponents/TranslatedTypography.tsx'
import { useTranslation } from 'react-i18next'
import { HEX_COLORS } from '../../constants/colors'
import { OrganizationRoleInfo } from '../organization/users/OrganizationRoleInfos.tsx'
import { useAppDispatch, useAppSelector } from '../../store'
import { prepareFocusAfterRemoval } from '../utils/focusAfterRemoval'

const Cell = styled(Grid)(({ theme }) => ({
    paddingRight: 12,
    [theme.breakpoints.down('xl')]: {
        paddingTop: 12,
    },
}))

const ButtonCell = styled(Grid)({
    textAlign: 'right',
})

export interface UserItemProps {
    userId: string
    ownerId: string
    currentUserId: string
    role: string
    /** Roles that can be picked, empty when the role cannot be changed. */
    userTypes: readonly string[]
    /** Takes the focus once the last listed user is removed. */
    emptyListFocusRef: RefObject<HTMLElement | null>
}

export const UserItem = ({
    userId,
    ownerId,
    currentUserId,
    role,
    userTypes,
    emptyListFocusRef,
}: UserItemProps) => {
    const { t } = useTranslation()
    const usersDetails = useAppSelector(getFilteredUsersSelector)
    const dispatch = useAppDispatch()
    const [confirmOwnerChange, setConfirmOwnerChange] = useState(false)

    const user: User | undefined = usersDetails[userId]

    const isOwner = userId === ownerId
    const isMe = currentUserId === userId

    useEffect(() => {
        dispatch(getUserDetails(userId))
    }, [dispatch, userId])

    const onUserRoleValueChange = (
        userId: string,
        oldRole: string,
        newRole: string
    ) => {
        if (oldRole === newRole) {
            return
        }
        if (newRole === ORGANIZATION_USER_ROLE_OWNER) {
            setConfirmOwnerChange(true)
        } else {
            dispatch(changeUserRole(userId, role, newRole))
        }
    }

    if (!user) {
        return ''
    }

    const userName = user.displayName || user.email || ''

    return (
        <OFListItem>
            <Cell size={{ xs: 12, sm: 7 }}>
                <Box sx={{ display: 'flex' }}>
                    <DecorativeAvatar
                        name={user.displayName}
                        src={user.photoURL}
                        style={{ marginRight: 12, marginTop: 2 }}
                    />
                    <Box>
                        <Typography>{user.displayName}</Typography>
                        <Typography style={{ color: HEX_COLORS.GRAY }}>
                            {user.email}
                        </Typography>
                    </Box>
                </Box>
            </Cell>
            <Cell size={{ xs: 12, sm: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <UserRoleSelect
                        disabled={isMe || isOwner}
                        selectedUserRole={role}
                        userName={userName}
                        userTypes={userTypes}
                        onRoleChange={(newRole) =>
                            onUserRoleValueChange(userId, role, newRole)
                        }
                    />
                    {userTypes.length > 0 && <OrganizationRoleInfo />}
                </Box>
            </Cell>
            <ButtonCell size={{ xs: 12, sm: 2 }}>
                {!isOwner && !isMe && (
                    <IconButton
                        aria-label={t('users.remove', { name: userName })}
                        onClick={async (event) => {
                            const moveFocus = prepareFocusAfterRemoval(
                                event.currentTarget,
                                emptyListFocusRef
                            )
                            await dispatch(removeUser(userId, role))
                            moveFocus()
                        }}
                        size="large"
                    >
                        <RemoveButton />
                    </IconButton>
                )}
            </ButtonCell>
            {confirmOwnerChange && (
                <SimpleDialog
                    onClose={() => setConfirmOwnerChange(false)}
                    onConfirm={() => {
                        setConfirmOwnerChange(false)
                        dispatch(
                            changeUserRole(
                                userId,
                                role,
                                ORGANIZATION_USER_ROLE_OWNER
                            )
                        )
                    }}
                    title={t('common.attention')}
                    cancelText={t('common.cancel')}
                    confirmText={t('organization.confirmOwnerButton')}
                    open={true}
                >
                    <TranslatedTypography i18nKey="organization.confirmOwner" />
                </SimpleDialog>
            )}
        </OFListItem>
    )
}
