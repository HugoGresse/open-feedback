import type { CSSProperties, HTMLAttributes } from 'react'
import { classNames } from '../../utils/classNames'
import styles from './Grid.module.css'

/** A row of 12 columns, wrapped, 16px apart. */
export const Grid = ({
    className,
    ...props
}: HTMLAttributes<HTMLDivElement>) => (
    <div className={classNames(styles.grid, className)} {...props} />
)

interface GridItemProps extends HTMLAttributes<HTMLDivElement> {
    /** Columns out of 12, from a phone up. */
    columns?: number
    /** From 600px wide. */
    tabletColumns?: number
    /** From 900px wide. */
    desktopColumns?: number
}

export const GridItem = ({
    columns = 12,
    tabletColumns = columns,
    desktopColumns = tabletColumns,
    className,
    ...props
}: GridItemProps) => {
    const style: CSSProperties & Record<`--${string}`, number> = {
        '--columns': columns,
        '--tablet-columns': tabletColumns,
        '--desktop-columns': desktopColumns,
    }
    return (
        <div
            className={classNames(styles.item, className)}
            style={style}
            {...props}
        />
    )
}
