interface Recaptcha {
    ready: (callback: () => void) => void
    execute: (siteKey: string, options: { action: string }) => Promise<string>
}

declare global {
    interface Window {
        grecaptcha?: Recaptcha
    }
}

let recaptcha: Promise<Recaptcha> | undefined

/** Google's script, once. A failed load can be tried again. */
const loadRecaptcha = (siteKey: string) => {
    recaptcha ??= new Promise<Recaptcha>((resolve, reject) => {
        const script = document.createElement('script')
        script.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`
        script.onload = () => {
            const { grecaptcha } = window
            if (grecaptcha) {
                grecaptcha.ready(() => resolve(grecaptcha))
            } else {
                reject(new Error('reCAPTCHA is missing'))
            }
        }
        script.onerror = () => {
            script.remove()
            reject(new Error('reCAPTCHA failed to load'))
        }
        document.head.append(script)
    }).catch((error: unknown) => {
        recaptcha = undefined
        throw error
    })
    return recaptcha
}

const send = async (form: HTMLFormElement, siteKey: string) => {
    const fields = new FormData(form)
    const grecaptcha = await loadRecaptcha(siteKey)
    const token = await grecaptcha.execute(siteKey, { action: 'contact' })
    // No content type, as the app did: JSON would need a preflight request.
    const response = await fetch(form.dataset['contact'] ?? '', {
        method: 'POST',
        body: JSON.stringify({
            email: fields.get('email'),
            message: fields.get('message'),
            recaptchaV3Response: token,
        }),
    })
    const { success } = (await response.json()) as { success: boolean }
    if (!success) {
        throw new Error('The contact function refused the message')
    }
}

export const setUpContactForm = (form: HTMLFormElement) => {
    const status = form.querySelector('[role=status]')
    const button = form.querySelector('button')
    const { recaptcha: siteKey, sending, success, error } = form.dataset
    if (!status || !button || !siteKey) {
        return
    }

    // Google only hears about the people who use the form.
    form.addEventListener(
        'focusin',
        () => loadRecaptcha(siteKey).catch(() => undefined),
        { once: true }
    )

    let isSending = false
    form.addEventListener('submit', async (event) => {
        event.preventDefault()
        if (isSending) {
            return
        }
        isSending = true
        // Not `disabled`: the button would lose the focus.
        button.setAttribute('aria-disabled', 'true')
        status.textContent = sending ?? ''
        try {
            await send(form, siteKey)
            form.reset()
            status.textContent = success ?? ''
        } catch (cause) {
            // biome-ignore lint/suspicious/noConsole: intentional log
            console.warn('Contact form', cause)
            status.textContent = error ?? ''
        }
        isSending = false
        button.removeAttribute('aria-disabled')
    })
    form.hidden = false
}
