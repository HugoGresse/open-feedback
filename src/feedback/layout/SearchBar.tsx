import { setTalksFilter } from '../../core/talks/talksActions'
import { useAppDispatch } from '../../store'
import { useTranslation } from 'react-i18next'
import { SearchIcon } from '../../baseComponents/ui/Icon.tsx'
import styles from './SearchBar.module.css'

export const SearchBar = () => {
    const { t } = useTranslation()
    const dispatch = useAppDispatch()

    return (
        <div className={styles.bar}>
            <label className={styles.field}>
                <SearchIcon className={styles.icon} />
                <input
                    className={styles.input}
                    type="text"
                    aria-label={t('searchPlaceholder')}
                    placeholder={t('searchPlaceholder')}
                    onChange={(event) =>
                        dispatch(setTalksFilter(event.target.value))
                    }
                />
            </label>
        </div>
    )
}
