import { type ReactNode, useId } from 'react'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'
import CloseIcon from '@mui/icons-material/Close'
import IconButton from '@mui/material/IconButton'
import Drawer, { drawerClasses, type DrawerProps } from '@mui/material/Drawer'
import { styled } from '@mui/material/styles'
import { useTranslation } from 'react-i18next'

const SidePanelDrawer = styled(Drawer)(({ theme }) => ({
    [`& .${drawerClasses.paper}`]: {
        maxWidth: 300,
        minWidth: 300,
        padding: 36,
        height: 'auto',
        bottom: 0,
        [theme.breakpoints.down('lg')]: {
            padding: 18,
            width: 'calc(100% - 36px)',
        },
    },
}))

export interface SidePanelLayoutProps {
    title?: ReactNode
    isOpen: boolean
    onClose: () => void
    children?: ReactNode
    // Extra props spread on the Drawer
    containerProps?: Partial<DrawerProps>
}

export const SidePanelLayout = ({
    title,
    isOpen,
    onClose,
    children,
    containerProps,
}: SidePanelLayoutProps) => {
    const { t } = useTranslation()
    const titleId = useId()

    return (
        <SidePanelDrawer
            anchor="right"
            open={isOpen}
            onClose={onClose}
            slotProps={{ paper: { 'aria-labelledby': titleId } }}
            {...containerProps}
        >
            <Box sx={{ margin: 1 }}>
                <Box sx={{ textAlign: 'right', marginBottom: 2 }}>
                    <IconButton
                        aria-label={t('baseComponents.closePanel')}
                        onClick={onClose}
                        size="large"
                    >
                        <CloseIcon />
                    </IconButton>
                </Box>
                <Typography id={titleId} variant="h6" component="h2">
                    {title}
                </Typography>
                {children}
            </Box>
        </SidePanelDrawer>
    )
}
