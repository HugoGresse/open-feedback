import { useTranslation } from 'react-i18next'
import { CircularProgress, styled, type Theme } from '@mui/material'
type ContainerProps = {
    theme?: Theme
    width: string
    height: string | number
    maxWidth: string | undefined
    appearDelayed: boolean
}

const Container = styled('div', {
    shouldForwardProp: (prop) => prop !== 'appearDelayed',
})(({ theme, width, height, maxWidth, appearDelayed }: ContainerProps) => {
    return {
        textAlign: 'center',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'column',
        ...(appearDelayed && {
            opacity: 0,
            transition: 'all 1s ease-in',
            animation: '1s appearDelayed',
            animationDelay: '500ms',
            animationFillMode: 'forwards',
        }),
        width: width,
        height: height,
        maxWidth: maxWidth,
        '& > div': {
            color: theme?.palette.primary.main,
        },

        '@keyframes appearDelayed': {
            from: { opacity: 0 },
            to: { opacity: 1 },
        },
    }
})

export const LoaderMatchParent = ({
    height = '100vh',
    width = '100%',
    style = {},
    maxWidth = undefined,
    appearDelayed = true,
}: {
    height?: string | number
    width?: string
    style?: object
    maxWidth?: string | undefined
    /**
     * Fades in after 500 ms, so that a short load shows no loader. False
     * where it takes over the loader of index.html, already on screen.
     */
    appearDelayed?: boolean
}) => {
    const { t } = useTranslation()
    return (
        <Container
            height={height}
            width={width}
            maxWidth={maxWidth}
            appearDelayed={appearDelayed}
        >
            <CircularProgress style={style} aria-label={t('common.loading')} />
        </Container>
    )
}
