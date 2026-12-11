import Box from '@mui/material/Box'
import { DinoBackground } from '../../../baseComponents/DinoBackground.tsx'
import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'

export interface NoDataProps {
    children?: ReactNode
    /** Displays the children if at least one of these values is truthy. */
    datas: unknown[]
    dinoStartDelay?: number
}

export const NoData = ({
    children,
    datas,
    dinoStartDelay = 0,
}: NoDataProps) => {
    const { t } = useTranslation()

    if (datas.filter((data) => !!data).length > 0) {
        return children
    }
    const isDesktop = window.screen.width > 1000

    return (
        <Box
            sx={{ display: 'flex', justifyContent: 'center', height: '150px' }}
        >
            {t('dashboard.noVotes')}
            <DinoBackground
                snake={false}
                speed={3}
                dinoScale={0.2}
                offsetY={isDesktop ? 260 : 90}
                spacing={isDesktop ? 2500 : 1000}
                startDelay={isDesktop ? dinoStartDelay * 1.4 : dinoStartDelay}
            />
        </Box>
    )
}
