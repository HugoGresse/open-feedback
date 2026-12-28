import type { CSSProperties } from 'react'
import type { Theme } from '@mui/material/styles'

/**
 * The colors of a Material UI theme as the `--of-*` CSS variables of the
 * components shared with the feedback app, which has no Material UI.
 */
export const plainThemeVariables = ({
    palette,
}: Theme): CSSProperties & Record<`--of-${string}`, string> => ({
    '--of-primary': palette.primary.main,
    '--of-primary-fill': palette.primary.main,
    '--of-primary-text': palette.primary.inputLabel ?? palette.primary.main,
    '--of-primary-dark': palette.primary.dark,
    '--of-primary-contrast': palette.primary.contrastText,
    '--of-text-primary': palette.text.primary,
    '--of-paper': palette.background.paper,
    '--of-divider': palette.divider,
})
