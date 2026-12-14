import { type AnchorHTMLAttributes, forwardRef } from 'react'
import { Link, useLocation } from 'wouter'
import { isActivePath } from '../../../utils/router'

export interface NavLinkMuiProps
    extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
    to: string
}

// A link with the `active` class and aria-current="page" while its page, or
// one of its sub pages, is open. Forwards its ref for MUI `component` props.
export const NavLinkMui = forwardRef<HTMLAnchorElement, NavLinkMuiProps>(
    function NavLinkMui({ to, className, ...props }, ref) {
        const [pathname] = useLocation()
        const isActive = isActivePath(pathname, to)
        return (
            <Link
                ref={ref}
                to={to}
                {...props}
                className={
                    [className, isActive && 'active']
                        .filter(Boolean)
                        .join(' ') || undefined
                }
                aria-current={isActive ? 'page' : undefined}
            />
        )
    }
)
