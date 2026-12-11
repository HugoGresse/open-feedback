import { Link, useParams } from 'react-router-dom'
import { SearchBar } from './SearchBar.tsx'
import ArrowBack from '@mui/icons-material/ArrowBack'
import CalendarToday from '@mui/icons-material/CalendarToday'
import { grey } from '@mui/material/colors'
import { darken, styled } from '@mui/material/styles'
import { useTranslation } from 'react-i18next'
import { Typography, useMediaQuery } from '@mui/material'
import { isInIFrame } from '../utils/isInIFrame'
import { useQuery } from '../../utils/useQuery'
import type { Project } from '../../core/models'

interface HeaderStyleProps {
    inIFrame: boolean
}

const Logo = styled('img')({
    marginRight: 20,
    maxHeight: 60,
    maxWidth: 200,
})

const IconLeft = styled('div')(({ theme }) => ({
    minWidth: 28,
    position: 'absolute',
    top: 0,
    '& a': {
        padding: 18,
        display: 'block',
        transition: 'background-color 200ms',
        '&:hover': {
            backgroundColor: darken(theme.palette.pageBackground, 0.2),
        },
    },
    '& svg': {
        color: theme.palette.textDimmed,
    },
}))

const IconRight = styled('div')(({ theme }) => ({
    minWidth: 28,
    position: 'absolute',
    right: 20,
    display: 'flex',
    gap: 10,
    alignItems: 'center',

    '& svg': {
        color: grey[600],
    },
    '& a': {
        padding: 8,
    },
    '& > *:hover': {
        backgroundColor: darken(theme.palette.pageBackground, 0.2),
    },
    '& > *': {
        borderRadius: 10,
        '&:hover': {
            backgroundColor: darken(theme.palette.pageBackground, 0.2),
        },
    },
}))

const BoxCenter = styled('div')(({ theme }) => ({
    width: '100%',
    marginLeft: 'auto',
    marginRight: 'auto',
    justifyContent: 'center',
    alignItems: 'center',
    display: 'flex',
    [theme.breakpoints.up('md')]: {
        justifyContent: 'flex-start',
        width: 900,
    },
}))

const Container = styled('header', {
    shouldForwardProp: (prop) => prop !== 'inIFrame',
})<HeaderStyleProps>(({ theme, inIFrame }) => ({
    backgroundColor: theme.palette.pageBackground,
    top: 0,
    left: 'auto',
    right: 0,
    position: inIFrame ? 'relative' : 'sticky',
    zIndex: 3,
    boxShadow: inIFrame ? 'none' : `0px 1px 15px ${theme.palette.headerShadow}`,
    marginBottom: 20,
}))

const HeaderBar = styled('div')({
    height: 65,
    display: 'flex',
    alignItems: 'center',
})

interface HeaderProps {
    project: Project
}

export const Header = ({ project }: HeaderProps) => {
    const { t } = useTranslation()
    const matchParams = useParams()
    const hideHeader = useQuery().get('hideHeader')
    const showProjectName = useMediaQuery(
        (theme) => theme.breakpoints.up('lg'),
        { noSsr: true }
    )

    if (hideHeader && hideHeader === 'true') {
        return null
    }

    return (
        <Container inIFrame={isInIFrame()}>
            <HeaderBar>
                <IconLeft>
                    {matchParams.talkId && (
                        <Link
                            title={t('talks.list')}
                            to={`/${matchParams.projectId}/${matchParams.date}`}
                        >
                            <ArrowBack color="primary" />
                        </Link>
                    )}
                </IconLeft>
                <IconRight>
                    {project.scheduleLink && (
                        <a
                            href={project.scheduleLink}
                            target="_blank"
                            title={`${project.name} website`}
                            rel="noopener noreferrer"
                        >
                            <CalendarToday />
                        </a>
                    )}
                </IconRight>
                <BoxCenter>
                    <Logo
                        src={project.logoSmall}
                        alt={`logo ${project.name}`}
                    />
                    {showProjectName && (
                        <Typography
                            variant="h1"
                            color="textPrimary"
                            aria-label={
                                project.hideEventName ? project.name : undefined
                            }
                        >
                            {!project.hideEventName && project.name}
                        </Typography>
                    )}
                </BoxCenter>
            </HeaderBar>
            {!matchParams.talkId && <SearchBar />}
        </Container>
    )
}
