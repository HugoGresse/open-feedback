import { useEffect, useState, forwardRef, useRef } from 'react'
import { useRoute } from 'wouter'
import { useTranslation } from 'react-i18next'
import { useNavigate } from '../../utils/router'
import { Modal, Slide } from '@mui/material'
import { OrganizationApp } from './OrganizationApp.tsx'
import Container from '@mui/material/Container'
import { styled } from '@mui/material/styles'
import { ROUTE_ADMIN } from '../RoutingMap'

const SlidingContainer = styled(Container)({
    display: 'flex',
    flexDirection: 'column',
    flex: '1 0 auto',
    zIndex: 1,
    WebkitOverflowScrolling: 'touch',
    position: 'fixed',
    overflowY: 'auto',
    top: 50,
    left: 0,
    right: 0,
    bottom: 0,
    height: 'auto',
    maxHeight: '100%',
    '&:focus': {
        outline: 'none',
    },
})

export const SlidingOrganizationApp = forwardRef<
    HTMLDivElement,
    Record<string, never>
>(function SlidingOrganizationApp(_props, ref) {
    const navigate = useNavigate()
    const { t } = useTranslation()
    const [open, setOpen] = useState(false)
    const [isClosing, setClosing] = useState(false)
    const [, params] = useRoute<{ organizationId: string }>(
        '/admin/org/:organizationId/*?'
    )
    const organizationId = params?.organizationId
    const mounted = useRef(false)
    useEffect(() => {
        mounted.current = true
    }, [])

    useEffect(() => {
        if (organizationId && !isClosing) {
            setOpen(true)
        }
    }, [organizationId, setOpen, isClosing])

    const close = () => {
        setClosing(true)
        setOpen(false)
    }

    return (
        <Modal
            ref={ref}
            open={open}
            slotProps={{
                backdrop: {
                    timeout: 500,
                },
            }}
            onClose={close}
        >
            <Slide
                in={open}
                direction="up"
                appear={mounted.current}
                timeout={500}
                onExited={() => {
                    navigate(ROUTE_ADMIN)
                    setClosing(false)
                }}
            >
                <SlidingContainer
                    maxWidth="md"
                    fixed
                    disableGutters
                    role="dialog"
                    aria-modal
                    aria-label={t('organization.title')}
                >
                    {open && organizationId && (
                        <OrganizationApp
                            key={organizationId}
                            organizationId={organizationId}
                            onClose={close}
                        />
                    )}
                </SlidingContainer>
            </Slide>
        </Modal>
    )
})
SlidingOrganizationApp.displayName = 'SlidingOrganizationApp'
