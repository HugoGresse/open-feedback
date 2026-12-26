import type { ReactNode } from 'react'
import { Button } from '../ui/Button.tsx'
import { ErrorIcon } from '../ui/Icon.tsx'
import { Text } from '../ui/Text.tsx'
import styles from './Error.module.css'

interface ErrorProps {
    error?: ReactNode
    errorDetail?: ReactNode
}

export const Error = ({ error, errorDetail }: ErrorProps) => {
    const reportString = `mailto:hugo.gresse@gmail.com?subject=OpenFeedback%20Error&body=${encodeURIComponent(
        `@error:${JSON.stringify(error)}@detail:${JSON.stringify(
            errorDetail
        )}@url:${JSON.stringify(window.location.href)}`
    )}`

    return (
        <div className={styles.error}>
            <ErrorIcon />
            <p>
                <b>{error}</b>
            </p>
            <p>Error:</p>
            <Text color="inherit" className={styles.detail}>
                {errorDetail}
            </Text>
            <Button
                variant="contained"
                className={styles.button}
                onClick={() => window.location.reload()}
            >
                Reload the page
            </Button>
            <Button
                variant="contained"
                className={styles.button}
                href={reportString}
            >
                Report
            </Button>
        </div>
    )
}
