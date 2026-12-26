import type {
    AnchorHTMLAttributes,
    ButtonHTMLAttributes,
    ReactNode,
} from 'react'
import { classNames } from '../../utils/classNames'
import { Spinner } from './Loader.tsx'
import styles from './Button.module.css'

interface ButtonOwnProps {
    variant?: 'text' | 'contained'
    color?: 'primary' | 'secondary' | 'inherit'
    icon?: ReactNode
}

type ButtonProps = ButtonOwnProps &
    // A link when it has an href
    (
        | (ButtonHTMLAttributes<HTMLButtonElement> & {
              href?: undefined
              /** Ignores the clicks, but keeps the focus. */
              loading?: boolean
          })
        | (AnchorHTMLAttributes<HTMLAnchorElement> & {
              href: string
              loading?: undefined
          })
    )

export const Button = ({
    variant = 'text',
    color = 'primary',
    icon,
    loading,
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
        loading && styles.loading,
        className
    )
    const content = (
        <>
            {icon && <span className={styles.icon}>{icon}</span>}
            {children}
            {loading && (
                <span className={styles.spinner} aria-hidden="true">
                    <Spinner
                        style={{ width: 16, height: 16, color: 'inherit' }}
                    />
                </span>
            )}
        </>
    )
    return props.href === undefined ? (
        <button
            type="button"
            {...props}
            className={classes}
            aria-disabled={loading || undefined}
            onClick={loading ? undefined : props.onClick}
        >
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
