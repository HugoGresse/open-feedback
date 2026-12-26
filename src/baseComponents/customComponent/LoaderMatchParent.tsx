import { useTheme } from '@mui/material/styles'
import { Loader, type LoaderProps } from '../ui/Loader.tsx'

/** The loader in the primary color of the Material UI theme around it. */
export const LoaderMatchParent = ({ style, ...props }: LoaderProps) => {
    const theme = useTheme()
    return (
        <Loader
            {...props}
            style={{ color: theme.palette.primary.main, ...style }}
        />
    )
}
