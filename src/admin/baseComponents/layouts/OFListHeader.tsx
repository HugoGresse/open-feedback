import { type ReactNode, type Ref, useRef } from 'react'
import Grid from '@mui/material/Grid'
import { OFInput } from '../form/input/OFInput.tsx'
import Fade from '@mui/material/Fade'
import CircularProgress from '@mui/material/CircularProgress'
import { OFButton } from '../button/OFButton.tsx'
import {
    OFSplitButton,
    type OFSplitButtonOption,
} from '../button/OFSplitButton.tsx'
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
    /** Other ways to do what the button does, in a menu next to it. */
    buttonOptions?: OFSplitButtonOption[]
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
    buttonOptions = [],
}: OFListHeaderProps) => {
    const { t } = useTranslation()
    const searchRef = useRef<HTMLInputElement>(null)

    const clearSearch = () => {
        filterChange?.('')
        // The clear button is gone with the search
        searchRef.current?.focus()
    }

    return (
        <Header container>
            {title && (
                <Grid size={{ xs: 8, sm: 6 }}>
                    <Typography variant="h6" component="h2">
                        {title}
                    </Typography>
                </Grid>
            )}
            {!disableFilter && (
                <Grid size={{ xs: 12, sm: 6 }}>
                    <OFInput
                        placeholder={t('baseComponents.search')}
                        inputRef={searchRef}
                        inputProps={{
                            'aria-label': t('baseComponents.search'),
                        }}
                        value={filterValue}
                        onChange={(event) => filterChange?.(event.target.value)}
                        endAdornment={
                            filterValue ? (
                                <InputAdornment position="end">
                                    <IconButton
                                        aria-label={t(
                                            'baseComponents.clearSearch'
                                        )}
                                        onClick={clearSearch}
                                        size="large"
                                    >
                                        <CloseIcon />
                                    </IconButton>
                                </InputAdornment>
                            ) : undefined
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

                {buttonText && buttonOptions.length > 0 && (
                    <OFSplitButton
                        buttonRef={buttonRef}
                        onClick={() => buttonClick?.()}
                        options={buttonOptions}
                        optionsLabel={t('baseComponents.moreOptions')}
                    >
                        {buttonText}
                    </OFSplitButton>
                )}
                {buttonText && buttonOptions.length === 0 && (
                    <OFButton ref={buttonRef} onClick={() => buttonClick?.()}>
                        {buttonText}
                    </OFButton>
                )}
            </HeaderRight>
        </Header>
    )
}
