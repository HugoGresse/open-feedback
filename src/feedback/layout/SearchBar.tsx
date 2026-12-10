import SearchIcon from '@mui/icons-material/Search'
import { setTalksFilter } from '../../core/talks/talksActions'
import { useAppDispatch } from '../../store'
import { useTranslation } from 'react-i18next'
import { styled, useTheme } from '@mui/material'
import InputAdornment from '@mui/material/InputAdornment'
import InputBase from '@mui/material/InputBase'
import { grey } from '@mui/material/colors'

const Container = styled('div')(({ theme }) => ({
    backgroundColor:
        theme.palette.mode === 'dark'
            ? theme.palette.background.paper
            : grey[100],
}))

const Wrapper = styled('div')(({ theme }) => ({
    width: '100%',
    marginLeft: 'auto',
    marginRight: 'auto',

    [theme.breakpoints.up('md')]: {
        width: 900,
    },
}))

export const SearchBar = () => {
    const { t } = useTranslation()
    const theme = useTheme()
    const dispatch = useAppDispatch()

    return (
        <Container>
            <Wrapper>
                <InputBase
                    sx={{
                        height: 55,

                        [theme.breakpoints.down('lg')]: {
                            paddingLeft: '10px',
                            paddingRight: '10px',
                        },
                    }}
                    placeholder={t('searchPlaceholder')}
                    fullWidth
                    onChange={(event) =>
                        dispatch(setTalksFilter(event.target.value))
                    }
                    startAdornment={
                        <InputAdornment position="start">
                            <SearchIcon
                                style={{ color: theme.palette.text.secondary }}
                            />
                        </InputAdornment>
                    }
                />
            </Wrapper>
        </Container>
    )
}
