import { Link, useParams } from 'wouter'
import { SearchBar } from './SearchBar.tsx'
import { useTranslation } from 'react-i18next'
import { ArrowBackIcon, CalendarIcon } from '../../baseComponents/ui/Icon.tsx'
import { Text } from '../../baseComponents/ui/Text.tsx'
import { isInIFrame } from '../utils/isInIFrame'
import { useQuery } from '../../utils/useQuery'
import { classNames } from '../../utils/classNames'
import type { Project } from '../../core/models'
import styles from './Header.module.css'

interface HeaderProps {
    project: Project
}

export const Header = ({ project }: HeaderProps) => {
    const { t } = useTranslation()
    const matchParams = useParams()
    const hideHeader = useQuery().get('hideHeader')

    if (hideHeader && hideHeader === 'true') {
        // An embedded page needs a title too
        return (
            <header>
                <Text variant="h1" visuallyHidden>
                    {project.name}
                </Text>
            </header>
        )
    }

    return (
        <header
            className={classNames(
                styles.header,
                isInIFrame() && styles.inIFrame
            )}
        >
            <div className={styles.bar}>
                <div className={styles.left}>
                    {matchParams.talkId && (
                        <Link
                            title={t('talks.list')}
                            to={`/${matchParams.projectId}/${matchParams.date}`}
                        >
                            <ArrowBackIcon />
                        </Link>
                    )}
                </div>
                <div className={styles.right}>
                    {project.scheduleLink && (
                        <a
                            href={project.scheduleLink}
                            target="_blank"
                            title={`${project.name} website`}
                            rel="noopener noreferrer"
                        >
                            <CalendarIcon />
                        </a>
                    )}
                </div>
                <div className={styles.center}>
                    <img
                        className={styles.logo}
                        src={project.logoSmall}
                        alt={`logo ${project.name}`}
                    />
                    <Text
                        variant="h1"
                        visuallyHidden={project.hideEventName}
                        className={styles.projectName}
                    >
                        {project.name}
                    </Text>
                </div>
            </div>
            {!matchParams.talkId && <SearchBar />}
        </header>
    )
}
