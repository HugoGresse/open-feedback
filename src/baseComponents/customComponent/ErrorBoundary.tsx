import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from '../ui/Button.tsx'
import styles from './ErrorBoundary.module.css'
import { createAlert } from '../../utils/alerting/createAlert'
import type { ErrorAlertFactory } from '../../utils/alerting/alerts'

interface ErrorBoundaryProps {
    errorToReport: ErrorAlertFactory
    children?: ReactNode
}

interface ErrorBoundaryState {
    hasError: boolean
    error?: unknown
}

export class ErrorBoundary extends Component<
    ErrorBoundaryProps,
    ErrorBoundaryState
> {
    constructor(props: ErrorBoundaryProps) {
        super(props)
        this.state = {
            hasError: false,
        }
    }

    static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
        return { hasError: true, error: error }
    }

    override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        if (import.meta.env.PROD) {
            createAlert(
                this.props.errorToReport(error, errorInfo.componentStack)
            )
        }
    }

    override render() {
        if (this.state.hasError) {
            return (
                <div className={styles.error}>
                    <h3>
                        Something went wrong. It may be linked to an issue with
                        Open Feedback itself or your internet connection.{' '}
                    </h3>
                    <p>
                        An alert has been triggered and someone will hopefully
                        fix this soon (I think it is me)
                    </p>
                    <br />
                    <pre>{String(this.state.error)}</pre>
                    <br />
                    <Button
                        className={styles.reload}
                        href={window.location.href}
                    >
                        Reload the page
                    </Button>
                    <br />
                    <br />
                    <Button
                        className={styles.report}
                        href="https://github.com/HugoGresse/open-feedback/issues"
                    >
                        Report the issue
                    </Button>
                </div>
            )
        }

        return this.props.children
    }
}
