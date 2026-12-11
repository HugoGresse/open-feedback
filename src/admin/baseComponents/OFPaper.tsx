import Paper, { type PaperProps } from '@mui/material/Paper'
import { darken, alpha, lighten, styled } from '@mui/material/styles'

const OFPaperRoot = styled(Paper)(({ theme }) => ({
    boxShadow: 'none',
    border: `1px solid
    ${
        theme.palette.mode === 'light'
            ? lighten(alpha(theme.palette.divider, 1), 0.88)
            : darken(alpha(theme.palette.divider, 1), 0.68)
    }`,
}))

export type OFPaperProps = PaperProps

export const OFPaper = (props: OFPaperProps) => <OFPaperRoot {...props} />
