import { useState } from 'react'
import { OFButton } from '../../../baseComponents/button/OFButton.tsx'
import DeleteForeverIcon from '@mui/icons-material/DeleteForever'
import { useTranslation } from 'react-i18next'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import DialogContentText from '@mui/material/DialogContentText'
import { useAppDispatch, useAppSelector } from '../../../../store'
import { getSelectedProjectIdSelector } from '../../core/projectSelectors'
import CircularProgress from '@mui/material/CircularProgress'
import { HEX_COLORS } from '../../../../constants/colors'
import { deleteProject } from '../../core/actions/deleteProject'
import { useNavigate } from '../../../../utils/router'

export const DeleteProject = () => {
    const navigate = useNavigate()
    const dispatch = useAppDispatch()
    const projectId = useAppSelector(getSelectedProjectIdSelector)
    const { t } = useTranslation()
    const [isDialogOpen, setDialogOpen] = useState(false)
    const [isDeleting, setDeleteState] = useState(false)

    return (
        <>
            <OFButton
                style={{ design: 'text' }}
                onClick={() => setDialogOpen(true)}
            >
                <DeleteForeverIcon />
                {t('settingsSetup.deleteEvent.button')}
            </OFButton>

            <Dialog
                open={isDialogOpen}
                onClose={() => setDialogOpen(false)}
                aria-labelledby="alert-dialog-title"
                aria-describedby="alert-dialog-description"
            >
                <DialogTitle
                    id="alert-dialog-title"
                    style={{ background: HEX_COLORS.DANGER, color: 'white' }}
                >
                    {t('settingsSetup.deleteEvent.confirmTitle')}
                </DialogTitle>
                <DialogContent>
                    <DialogContentText id="alert-dialog-description">
                        <br />
                        <b>
                            {t('settingsSetup.deleteEvent.confirmDescription')}
                        </b>
                    </DialogContentText>
                </DialogContent>
                <DialogActions>
                    <OFButton
                        disabled={isDeleting}
                        onClick={() => setDialogOpen(false)}
                        style={{ design: 'text' }}
                    >
                        {t('common.cancel')}
                    </OFButton>
                    <OFButton
                        onClick={() => {
                            // Always set under <Project>.
                            if (!projectId) return
                            setDeleteState(true)
                            dispatch(deleteProject(projectId, t))
                                .then(() => {
                                    navigate('/admin')
                                })
                                .catch(() => {
                                    setDeleteState(false)
                                    // nothing to do
                                })
                        }}
                        disabled={isDeleting}
                        style={{ customBg: HEX_COLORS.DANGER }}
                    >
                        {t('settingsSetup.deleteEvent.button')}
                        {isDeleting && (
                            <CircularProgress
                                style={{
                                    height: 20,
                                    width: 20,
                                    color: 'white',
                                    marginLeft: 10,
                                }}
                            />
                        )}
                    </OFButton>
                </DialogActions>
            </Dialog>
        </>
    )
}
