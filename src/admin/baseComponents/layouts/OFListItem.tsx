import Grid, { type GridProps } from '@mui/material/Grid'
import { forwardRef } from 'react'
import { darken, alpha, lighten } from '@mui/material/styles'
import { styled } from '@mui/material/styles'

export type OFListItemProps = GridProps & {
    noBorderBottom?: boolean
}

const StyledGrid = styled(Grid)<OFListItemProps>(
    ({ theme, noBorderBottom }) => ({
        // Grid v1 containers were full width, v2 ones size to their content
        // when their parent is a flex row (a Grid container list)
        width: '100%',
        padding: '12px 30px',
        borderBottom: noBorderBottom
            ? 'none'
            : `1px solid ${
                  theme.palette.mode === 'light'
                      ? lighten(alpha(theme.palette.divider, 1), 0.88)
                      : darken(alpha(theme.palette.divider, 1), 0.68)
              }`,
        alignItems: 'flex-start',
    })
)

export const OFListItem = forwardRef<HTMLDivElement, OFListItemProps>(
    ({ children, ...props }, ref) => {
        return (
            <StyledGrid ref={ref} container component="li" {...props}>
                {children}
            </StyledGrid>
        )
    }
)

OFListItem.displayName = 'OFListItem'
