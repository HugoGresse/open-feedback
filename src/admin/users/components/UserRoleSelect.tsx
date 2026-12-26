import { useTranslation } from 'react-i18next'
import { MenuItem, Select } from '@mui/material'
import { OFInput } from '../../baseComponents/form/input/OFInput.tsx'

export interface UserRoleSelectProps {
    selectedUserRole: string
    /** Of the user the role is for. */
    userName: string
    userTypes: readonly string[]
    onRoleChange: (newRole: string) => void
    disabled?: boolean
}

export const UserRoleSelect = ({
    selectedUserRole,
    userName,
    userTypes,
    onRoleChange,
    disabled,
}: UserRoleSelectProps) => {
    const { t } = useTranslation()
    if (!userTypes.length) {
        return selectedUserRole
    }

    return (
        <Select
            value={selectedUserRole}
            disabled={disabled}
            input={<OFInput />}
            SelectDisplayProps={{
                'aria-label': t('users.roleOf', { name: userName }),
            }}
            onChange={(event) => onRoleChange(event.target.value)}
        >
            {userTypes.map((type) => (
                <MenuItem key={type} value={type}>
                    {t(`users.${type}`)}
                </MenuItem>
            ))}
        </Select>
    )
}
