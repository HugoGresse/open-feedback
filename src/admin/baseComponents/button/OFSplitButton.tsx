import { type ReactNode, type Ref, useId, useState } from 'react'
import Box from '@mui/material/Box'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown'
import { OFButton } from './OFButton.tsx'

export interface OFSplitButtonOption {
    label: string
    onClick: () => void
}

export interface OFSplitButtonProps {
    children: ReactNode
    onClick: () => void
    buttonRef?: Ref<HTMLButtonElement>
    options: OFSplitButtonOption[]
    /** Accessible name of the arrow that opens the options. */
    optionsLabel: string
}

/** A button with a menu of other ways to do the same thing. */
export const OFSplitButton = ({
    children,
    onClick,
    buttonRef,
    options,
    optionsLabel,
}: OFSplitButtonProps) => {
    const id = useId()
    const [anchor, setAnchor] = useState<HTMLElement | null>(null)
    const isOpen = !!anchor

    return (
        <Box sx={{ display: 'inline-flex', gap: '1px' }}>
            <OFButton
                ref={buttonRef}
                onClick={onClick}
                style={{ borderTopRightRadius: 0, borderBottomRightRadius: 0 }}
            >
                {children}
            </OFButton>
            <OFButton
                id={`${id}-button`}
                aria-label={optionsLabel}
                aria-haspopup="menu"
                aria-controls={isOpen ? `${id}-menu` : undefined}
                aria-expanded={isOpen}
                onClick={(event) => setAnchor(event.currentTarget)}
                style={{
                    minWidth: 0,
                    borderTopLeftRadius: 0,
                    borderBottomLeftRadius: 0,
                }}
            >
                <ArrowDropDownIcon />
            </OFButton>
            <Menu
                id={`${id}-menu`}
                anchorEl={anchor}
                open={isOpen}
                onClose={() => setAnchor(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                slotProps={{ list: { 'aria-labelledby': `${id}-button` } }}
            >
                {options.map((option) => (
                    <MenuItem
                        key={option.label}
                        onClick={() => {
                            setAnchor(null)
                            option.onClick()
                        }}
                    >
                        {option.label}
                    </MenuItem>
                ))}
            </Menu>
        </Box>
    )
}
