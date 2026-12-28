import type { Components, Theme } from '@mui/material/styles'

/**
 * The main color of the admin is readable behind a white text, but not as a
 * text on a gray page: the buttons without background use the darker one of the
 * input labels.
 */
export const themeComponents: Components<Theme> = {
    MuiButton: {
        styleOverrides: {
            root: ({ theme, ownerState }) =>
                ownerState.color === 'primary' &&
                ownerState.variant !== 'contained' && {
                    color:
                        theme.palette.primary.inputLabel ??
                        theme.palette.primary.main,
                },
        },
    },
}
