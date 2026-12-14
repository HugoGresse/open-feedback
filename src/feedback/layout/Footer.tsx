import { useTranslation } from 'react-i18next'
import { Box, useTheme } from '@mui/material'
import Link from '@mui/material/Link'
import { useOSSSponsors } from '../../baseComponents/useOSSSponsors.ts'

export const Footer = () => {
    const { t } = useTranslation()
    const theme = useTheme()
    const isDarkMode = theme.palette.mode === 'dark'
    const logoColor = isDarkMode ? 'white' : 'black'

    const sponsors = useOSSSponsors()

    return (
        <Box
            component="footer"
            sx={{
                display: 'flex',
                alignItems: 'top',
                justifyContent: 'center',
                padding: 1,
                marginTop: 2,
                flexWrap: 'wrap',
                gap: 2,
                color: theme.palette.textDimmed,
            }}
        >
            <Box sx={{ display: 'flex', flexDirection: 'row' }}>
                <span style={{ marginRight: 6, marginTop: -2 }}>
                    {t('footer.madeBy')}
                </span>
                <a
                    href="https://github.com/HugoGresse/open-feedback"
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    <img
                        height="25"
                        loading="lazy"
                        src={`/static/logos/openfeedback-${logoColor}-orange.svg`}
                        alt="open feedback"
                    />
                </a>
            </Box>

            <Box
                sx={{
                    display: 'flex',
                    flexDirection: 'row',
                    paddingRight: 1.8,
                    paddingTop: 0.5,
                    gap: 2,
                    borderRadius: 10,
                    border: '1px solid #888',
                    alignItems: 'center',
                    marginTop: -2,
                    marginLeft: 2,
                    justifyContent: 'center',
                    flexWrap: 'wrap',
                }}
            >
                <Box sx={{ marginInlineEnd: 2 }}>
                    <Link
                        href="https://github.com/sponsors/HugoGresse"
                        target="_blank"
                        rel="noopener noreferrer"
                        sx={{
                            color: theme.palette.textDimmed,
                            textDecoration: 'none',
                            '&:hover': {
                                opacity: 0.4,
                                transition: 'opacity 0.2s ease-in-out',
                            },
                        }}
                    >
                        <span
                            style={{ left: 16, top: -2, position: 'relative' }}
                        >
                            {t('common.becomeSponsor')}
                        </span>
                    </Link>
                </Box>
                {sponsors.map((sponsor) => (
                    <Box
                        component="a"
                        href={sponsor.website}
                        target="_blank"
                        key={sponsor.name}
                        onClick={() => {
                            fetch(sponsor.tracking)
                        }}
                        sx={{
                            '&:hover': {
                                opacity: 0.4,
                                transition: 'opacity 0.2s ease-in-out',
                            },
                        }}
                    >
                        <img
                            src={
                                (isDarkMode && sponsor.logoDark) || sponsor.logo
                            }
                            alt={sponsor.name}
                            loading="lazy"
                            style={{ height: 30, borderRadius: 5 }}
                        />
                    </Box>
                ))}
            </Box>
        </Box>
    )
}
