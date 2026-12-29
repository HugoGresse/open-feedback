import { useEffect, useState } from 'react'
import HelpIcon from '@mui/icons-material/HelpOutlineOutlined'
import IconButton from '@mui/material/IconButton'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import { useTranslation } from 'react-i18next'
import { websiteUrl } from '../../utils/websiteUrl'
import { hideSmallChat, openSmallChat } from '../utils/smallchat'

export interface HelpProps {
    buttonClass?: string
}

export const Help = ({ buttonClass }: HelpProps) => {
    const { t, i18n } = useTranslation()
    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)
    const [isSupportOpen, setSupportOpen] = useState(false)

    useEffect(() => {
        if (isSupportOpen) {
            openSmallChat()
        } else {
            hideSmallChat()
        }
        return () => {
            hideSmallChat()
        }
    }, [isSupportOpen])

    const openSupport = () => {
        setAnchorEl(null)
        setSupportOpen(true)
    }

    const closeSupportClick = () => {
        setSupportOpen(false)
        setAnchorEl(null)
    }

    return (
        <>
            <IconButton
                className={buttonClass}
                aria-label={t('layout.help')}
                aria-haspopup="menu"
                aria-expanded={!!anchorEl}
                onClick={(event) => setAnchorEl(event.currentTarget)}
            >
                <HelpIcon />
            </IconButton>
            <Menu
                anchorEl={anchorEl}
                keepMounted
                open={Boolean(anchorEl)}
                onClose={() => setAnchorEl(null)}
            >
                <MenuItem
                    component={'a'}
                    target="_blank"
                    href={websiteUrl('/#faq', i18n.resolvedLanguage)}
                >
                    {t('layout.faq')}
                </MenuItem>
                {!isSupportOpen && (
                    <MenuItem onClick={() => openSupport()}>
                        {t('layout.support')}
                    </MenuItem>
                )}
                {isSupportOpen && (
                    <MenuItem onClick={() => closeSupportClick()}>
                        {t('layout.closeSupport')}
                    </MenuItem>
                )}
            </Menu>
        </>
    )
}
