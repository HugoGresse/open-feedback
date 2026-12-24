import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import FormControlLabel from '@mui/material/FormControlLabel'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import { OFFormControl } from '../../../baseComponents/form/formControl/OFFormControl.tsx'
import { SimpleDialog } from '../../../baseComponents/layouts/SimpleDialog.tsx'

export interface PrivateCommentsSwitchProps {
    isPrivate: boolean
    onChange: (isPrivate: boolean) => Promise<unknown>
}

/**
 * Saved on its own once confirmed, not with the auto-saved settings: these are
 * written all together, so a page opened before the comments were made private
 * would publish them again when changing another setting.
 */
export const PrivateCommentsSwitch = ({
    isPrivate,
    onChange,
}: PrivateCommentsSwitchProps) => {
    const { t } = useTranslation()
    const [isDialogOpen, setDialogOpen] = useState(false)
    // Set when the dialog opens: its text must not change while it closes
    const [target, setTarget] = useState(!isPrivate)
    const [isSaving, setSaving] = useState(false)
    const texts = `settingsSetup.privateComments.${target ? 'enable' : 'disable'}`

    const save = async () => {
        if (isSaving) return
        setSaving(true)
        try {
            await onChange(target)
        } finally {
            setSaving(false)
            setDialogOpen(false)
        }
    }

    return (
        <OFFormControl fieldName="privateComments">
            <FormControlLabel
                label={t('settingsSetup.privateComments.label')}
                labelPlacement="start"
                control={
                    <Switch
                        name="privateComments"
                        checked={isPrivate}
                        onChange={() => {
                            setTarget(!isPrivate)
                            setDialogOpen(true)
                        }}
                    />
                }
            />
            <SimpleDialog
                open={isDialogOpen}
                // A save cannot be cancelled: offline, it is sent later
                onClose={() => {
                    if (!isSaving) setDialogOpen(false)
                }}
                onConfirm={save}
                title={t(`${texts}.title`)}
                confirmText={t(`${texts}.confirm`)}
                cancelText={!isSaving && t('common.cancel')}
                confirmLoading={isSaving}
            >
                <Typography sx={{ whiteSpace: 'pre-line' }}>
                    {t(`${texts}.description`)}
                </Typography>
            </SimpleDialog>
        </OFFormControl>
    )
}
