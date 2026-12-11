import { Component, type ReactNode } from 'react'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import ListItemButton from '@mui/material/ListItemButton'
import { NavLinkMui } from './NavLinkMui.tsx'

export interface OFMenuItemProps {
    to: string
    icon: ReactNode
    text: ReactNode
    iconClassName?: string
}

export class OFMenuItem extends Component<OFMenuItemProps> {
    override render() {
        const { to, icon, text, iconClassName } = this.props
        return (
            <ListItemButton component={NavLinkMui} to={to}>
                <ListItemIcon className={iconClassName}>{icon}</ListItemIcon>
                <ListItemText
                    slotProps={{
                        primary: { color: 'textPrimary' },
                    }}
                    primary={text}
                />
            </ListItemButton>
        )
    }
}
