import { useTranslation } from 'react-i18next'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import { OFButton } from './button/OFButton.tsx'
import DialogContentText from '@mui/material/DialogContentText'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import { HEX_COLORS } from '../../constants/colors'

export interface DonateToActivateDialogProps {
    isDialogOpen: boolean
    onClose: () => void
}

export const DonateToActivateDialog = ({
    isDialogOpen,
    onClose,
}: DonateToActivateDialogProps) => {
    const { t } = useTranslation()

    return (
        <Dialog
            open={isDialogOpen}
            onClose={onClose}
            aria-labelledby="donate-dialog-description"
        >
            <DialogContent>
                <DialogContentText id="donate-dialog-description">
                    <b>{t('common.donationHint')}</b>
                </DialogContentText>
            </DialogContent>
            <DialogActions>
                <OFButton onClick={onClose} style={{ design: 'text' }}>
                    {t('common.close')}
                </OFButton>
                <OFButton
                    onClick={() => {
                        onClose()
                    }}
                    component="a"
                    href="https://github.com/sponsors/HugoGresse"
                    target="_blank"
                    endIcon={<OpenInNewIcon />}
                    style={{ customBg: HEX_COLORS.DANGER }}
                >
                    {t('common.donationContinue')}
                </OFButton>
            </DialogActions>
        </Dialog>
    )
}
