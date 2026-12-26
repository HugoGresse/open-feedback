import type { HTMLAttributes } from 'react'
import { classNames } from '../../utils/classNames'
import styles from './Text.module.css'

const ELEMENTS = {
    h1: 'h1',
    h2: 'h2',
    h3: 'h3',
    h4: 'h4',
    h6: 'h6',
    body1: 'p',
    body2: 'p',
} as const

interface TextProps extends HTMLAttributes<HTMLElement> {
    /** Size and weight of the text. */
    variant?: keyof typeof ELEMENTS
    /** The element, when it is not the one the variant is named after. */
    as?: 'p' | 'span' | 'h1' | 'h2' | 'h3'
    color?: 'primary' | 'secondary' | 'inherit'
    /** Read by screen readers, not shown. */
    visuallyHidden?: boolean
}

export const Text = ({
    variant = 'body1',
    as,
    color = 'primary',
    visuallyHidden,
    className,
    ...props
}: TextProps) => {
    const Element = as ?? ELEMENTS[variant]

    return (
        <Element
            className={classNames(
                styles.text,
                styles[variant],
                styles[color],
                visuallyHidden && styles.visuallyHidden,
                className
            )}
            {...props}
        />
    )
}
