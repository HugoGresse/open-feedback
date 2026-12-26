import { useTranslation } from 'react-i18next'
import { useOSSSponsors } from '../../baseComponents/useOSSSponsors.ts'
import { useThemeColorScheme } from '../FeedbackTheme.tsx'
import styles from './Footer.module.css'

export const Footer = () => {
    const { t } = useTranslation()
    const isDarkMode = useThemeColorScheme() === 'dark'
    const logoColor = isDarkMode ? 'white' : 'black'

    const sponsors = useOSSSponsors()

    return (
        <footer className={styles.footer}>
            <div className={styles.madeBy}>
                <span>{t('footer.madeBy')}</span>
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
            </div>

            <div className={styles.sponsors}>
                <div className={styles.becomeSponsor}>
                    <a
                        href="https://github.com/sponsors/HugoGresse"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        <span>{t('common.becomeSponsor')}</span>
                    </a>
                </div>
                {sponsors.map((sponsor) => (
                    <a
                        href={sponsor.website}
                        target="_blank"
                        rel="noopener"
                        key={sponsor.name}
                        onClick={() => {
                            fetch(sponsor.tracking)
                        }}
                    >
                        <img
                            className={styles.sponsorLogo}
                            src={
                                (isDarkMode && sponsor.logoDark) || sponsor.logo
                            }
                            alt={sponsor.name}
                            loading="lazy"
                        />
                    </a>
                ))}
            </div>
        </footer>
    )
}
