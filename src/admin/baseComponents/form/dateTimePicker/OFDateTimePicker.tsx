import { useRef, useState } from 'react'
import type { FieldProps } from 'formik'
import type { DateTime } from 'luxon'
import { OFDateTimeField } from './OFDateTimeField.tsx'
import {
    DateTimePicker,
    type DateTimePickerProps,
    DEFAULT_DESKTOP_MODE_MEDIA_QUERY,
} from '@mui/x-date-pickers'
import { renderTimeViewClock } from '@mui/x-date-pickers/timeViewRenderers'
import { useTranslation } from 'react-i18next'
import { getFieldLabelId } from '../formControl/OFFormControl.tsx'
import useMediaQuery from '@mui/material/useMediaQuery'
import { toReferenceDate } from './toReferenceDate'

export interface OFDateTimePickerProps
    extends Pick<FieldProps<DateTime | null>, 'field' | 'form'>,
        Omit<Partial<DateTimePickerProps>, 'name' | 'value' | 'format'> {
    format?: string
    /** ISO date-time an empty picker opens on, unless `referenceDate` is set. */
    initialFocusedDate?: string | null
    /** Backspace and Delete empty the field. */
    isClearable?: boolean
}

export const OFDateTimePicker = ({
    field,
    form,
    format,
    initialFocusedDate,
    isClearable,
    ...other
}: OFDateTimePickerProps) => {
    const { t } = useTranslation()
    const [isOpen, setIsOpen] = useState(false)
    const currentError = form.errors[field.name]
    // Same choice of variant as DateTimePicker's own
    const isDesktop = useMediaQuery(DEFAULT_DESKTOP_MODE_MEDIA_QUERY, {
        defaultMatches: true,
    })
    // On mobile, MUI X v9 no longer goes from the date to the time on its own
    const [mobileView, setMobileView] =
        useState<NonNullable<DateTimePickerProps['view']>>('day')
    // The value Cancel goes back to (MUI X v9 goes back to the last value
    // picked in it, missing the ones the form set, e.g. the end time)
    const valueAtOpen = useRef(field.value)

    const onOpen = () => {
        valueAtOpen.current = field.value
        setMobileView('day')
        setIsOpen(true)
    }

    return (
        <DateTimePicker
            open={isOpen}
            onOpen={onOpen}
            onClose={() => setIsOpen(false)}
            disabled={!!form.isSubmitting}
            name={field.name}
            value={field.value}
            format={format}
            referenceDate={toReferenceDate(initialFocusedDate)}
            minutesStep={5}
            ampm={false}
            // MUI X v7 defaults: on desktop, the picker closes once the
            // minutes are picked and only shows OK; on mobile Cancel and OK.
            closeOnSelect={isDesktop}
            onError={(error) => {
                // handle as a side effect
                if (error !== currentError) {
                    // The picker reports `null` when the value is valid; it is
                    // stored as is in Formik errors.
                    form.setFieldError(field.name, error as string | undefined)
                }
            }}
            onChange={(date) => {
                form.setFieldValue(field.name, date, false)
                if (!isDesktop && mobileView === 'day') {
                    setMobileView('hours')
                }
            }}
            onCancel={() =>
                form.setFieldValue(field.name, valueAtOpen.current, false)
            }
            {...(!isDesktop && {
                view: mobileView,
                onViewChange: setMobileView,
                // The analog clock of MUI X v7, not v9's digital lists
                viewRenderers: {
                    hours: renderTimeViewClock,
                    minutes: renderTimeViewClock,
                    seconds: renderTimeViewClock,
                },
            })}
            slots={{
                field: OFDateTimeField,
            }}
            // The labels start with the numbers as displayed, "05" and not "5"
            localeText={{
                hoursClockNumberText: (hours) =>
                    t('baseComponents.hours', {
                        value: hours.padStart(2, '0'),
                    }),
                minutesClockNumberText: (minutes) =>
                    t('baseComponents.minutes', {
                        value: minutes.padStart(2, '0'),
                    }),
            }}
            slotProps={{
                field: {
                    clearable: isClearable,
                    // setTouched would replace the touched state of the other
                    // fields
                    onFocus: () => form.setFieldTouched(field.name, true),
                },
                popper: { 'aria-labelledby': getFieldLabelId(field.name) },
                actionBar: {
                    actions: isDesktop ? ['accept'] : ['cancel', 'accept'],
                },
            }}
            {...other}
        />
    )
}
