import { createContext, type ReactNode, useContext } from 'react'
import { classNames } from '../utils/classNames'
import type { ColorScheme } from './useColorScheme'
import styles from './FeedbackTheme.module.css'

const ColorSchemeContext = createContext<ColorScheme>('light')

/** For what CSS can't choose, like the source of an image. */
export const useThemeColorScheme = () => useContext(ColorSchemeContext)

interface FeedbackThemeProps {
    colorScheme: ColorScheme
    className?: string
    children?: ReactNode
}

/**
 * The colors of the feedback app, as the `--of-*` CSS variables of its
 * children. Also used by the admin to preview votes.
 */
export const FeedbackTheme = ({
    colorScheme,
    className,
    children,
}: FeedbackThemeProps) => (
    <ColorSchemeContext.Provider value={colorScheme}>
        <div className={classNames(styles[colorScheme], className)}>
            {children}
        </div>
    </ColorSchemeContext.Provider>
)
