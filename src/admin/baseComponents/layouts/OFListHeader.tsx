import type { ReactNode, Ref } from 'react'
import Grid from '@mui/material/Grid'
import { OFInput } from '../form/input/OFInput.tsx'
import Fade from '@mui/material/Fade'
import CircularProgress from '@mui/material/CircularProgress'
import { OFButton } from '../button/OFButton.tsx'
import { styled } from '@mui/material/styles'
import { Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import InputAdornment from '@mui/material/InputAdornment'
import IconButton from '@mui/material/IconButton'
import CloseIcon from '@mui/icons-material/Close'

const Progress = styled(CircularProgress)({
    width: 30,
    height: 30,
    marginRight: 10,
    position: 'relative',
    verticalAlign: 'middle',
})

const Header = styled(Grid)({
    // Grid v1 containers were full width
    width: '100%',
    padding: 20,
})

const HeaderRight = styled(Grid, {
    shouldForwardProp: (prop) => prop !== 'hasTitle',
})<{ hasTitle: boolean }>(({ theme, hasTitle }) => ({
    textAlign: 'right',
    [theme.breakpoints.down('xl')]: {
        marginTop: hasTitle ? 0 : 12,
    },
}))

export interface OFListHeaderProps {
    title?: ReactNode
    filterValue?: string
    // Required unless `disableFilter` is set
    filterChange?: (value: string) => void
    disableFilter?: boolean
    buttonProcessing?: boolean
    // Required when `buttonText` is set
    buttonClick?: () => void
    buttonText?: ReactNode
    buttonRef?: Ref<HTMLButtonElement>
}

export const OFListHeader = ({
    title,
    filterValue,
    filterChange,
    disableFilter,
    buttonProcessing,
    buttonClick,
    buttonText,
    buttonRef,
}: OFListHeaderProps) => {
    const { t } = useTranslation()

    return (
        <Header container>
            {title && (
                <Grid
                    size={{ xs: 8, sm: 6 }}
                    component={Typography}
                    variant="h6"
                >
                    {title}
                </Grid>
            )}
            {!disableFilter && (
                <Grid size={{ xs: 12, sm: 6 }}>
                    <OFInput
                        placeholder={t('baseComponents.search')}
                        value={filterValue}
                        onChange={(event) => filterChange?.(event.target.value)}
                        endAdornment={
                            <InputAdornment position="end">
                                <IconButton
                                    aria-label="Remove current search"
                                    onClick={() => filterChange?.('')}
                                    size="large"
                                >
                                    {filterValue ? <CloseIcon /> : ''}
                                </IconButton>
                            </InputAdornment>
                        }
                    />
                </Grid>
            )}

            <HeaderRight
                size={{ xs: title ? 4 : 12, sm: 6 }}
                hasTitle={!!title}
            >
                <Fade in={buttonProcessing}>
                    <Progress size={30} />
                </Fade>

                {buttonText && (
                    <OFButton ref={buttonRef} onClick={() => buttonClick?.()}>
                        {buttonText}
                    </OFButton>
                )}
            </HeaderRight>
        </Header>
    )
}
