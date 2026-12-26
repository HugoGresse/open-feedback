import type {
    AnchorHTMLAttributes,
    ButtonHTMLAttributes,
    ReactNode,
} from 'react'
import { classNames } from '../../utils/classNames'
import styles from './Button.module.css'

interface ButtonOwnProps {
    variant?: 'text' | 'contained'
    color?: 'primary' | 'secondary'
    icon?: ReactNode
}

type ButtonProps = ButtonOwnProps &
    // A link when it has an href
    (
        | (ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined })
        | (AnchorHTMLAttributes<HTMLAnchorElement> & { href: string })
    )

export const Button = ({
    variant = 'text',
    color = 'primary',
    icon,
    className,
    children,
    ...props
}: ButtonProps) => {
    const classes = classNames(
        // Not from the module: what the E2E accessibility checks look for
        'of-button',
        styles.button,
        styles[variant],
        styles[color],
        className
    )
    const content = (
        <>
            {icon && <span className={styles.icon}>{icon}</span>}
            {children}
        </>
    )
    return props.href === undefined ? (
        <button type="button" {...props} className={classes}>
            {content}
        </button>
    ) : (
        <a {...props} className={classes}>
            {content}
        </a>
    )
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    'aria-label': string
}

export const IconButton = ({ className, ...props }: IconButtonProps) => (
    <button
        type="button"
        {...props}
        className={classNames(styles.button, styles.iconButton, className)}
    />
)
