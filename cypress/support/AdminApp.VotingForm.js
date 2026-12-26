export const VOTE_ITEM_TYPES = {
    chip: 'Chip',
    text: 'Text',
}

export class VotingForm {
    open() {
        cy.contains('Voting Form').click()
    }

    save(doubleConfirm, useShortcut) {
        if (useShortcut) {
            cy.typeSaveButtons()
        } else {
            cy.contains('Save').click()
        }

        if (doubleConfirm) {
            cy.get('body').should('contain', 'Vote type changed')
            cy.get('div[role=presentation]').contains('Save').click()
        }
        cy.get('.MuiSnackbarContent-message').should(
            'contain',
            'Voting form saved'
        )
    }

    assertVoteItemLength(requiredLength, additionalLang, langCountHalf = true) {
        // For some reason, the length of the div for the lang is not the same between organization and event voting form
        cy.get('li[data-testid=VoteItem] input[type=text]').should(
            'have.length',
            requiredLength
        )
        if (additionalLang) {
            cy.get(`div[aria-label="${additionalLang}"`).should(
                'have.length',
                langCountHalf ? requiredLength / 2 : requiredLength
            )
        }
    }

    assertVoteItem(position, name, type, inputPos = 0) {
        cy.get('li[data-testid=VoteItem]')
            .eq(position)
            .then(($element) => {
                cy.wrap($element).should('contain', type)
                cy.wrap($element).within(() => {
                    cy.get('input[type=text]')
                        .eq(inputPos)
                        .should('have.value', name)
                })
            })
    }

    addVoteItem(name) {
        cy.contains('New item').click()
        cy.get('input[type=text]').last().type(name)
    }

    addVoteItemWithLang(nameDefault, nameInLang, lang) {
        cy.contains('New item').click()
        cy.get(`div[aria-label="${lang}"]`)
            .last()
            .parent()
            .within(() => {
                cy.get('input[type=text]').last().type(nameInLang)
                cy.get('input[type=text]')
                    .last()
                    .parent()
                    .prev()
                    .within(() => {
                        cy.get('input').type(nameDefault)
                    })
            })
    }

    // inputPos: 0 for the name of the item, then its translations
    getInput(position, inputPos = 0) {
        return cy
            .get('li[data-testid=VoteItem]')
            .eq(position)
            .find('input[type=text]')
            .eq(inputPos)
    }

    getHandle(position) {
        return cy
            .get('li[data-testid=VoteItem]')
            .eq(position)
            .find('button[aria-label="drag to reorder"]')
    }

    getNewItemButton() {
        return cy.get('button[aria-label="new vote item"]')
    }

    // dnd-kit only listens to real keyboard events
    pressKeyOnHandle(position, code, options) {
        this.getHandle(position).trigger('keydown', {
            eventConstructor: 'KeyboardEvent',
            key: code === 'Space' ? ' ' : code,
            code,
            // The copy of the item covers the handle
            force: true,
            scrollBehavior: false,
            ...options,
        })
    }

    // Picks an item up with the mouse, without moving it
    pickUpVoteItem(position) {
        this.getHandle(position).trigger('pointerdown', {
            eventConstructor: 'PointerEvent',
            isPrimary: true,
            button: 0,
        })
    }

    removeVoteItem(position) {
        cy.get('li[data-testid=VoteItem]')
            .eq(position)
            .within(() => {
                cy.get(`button[aria-label=delete]`).click()
            })
    }

    // Drags the item at fromPosition onto another row, at toPosition.
    //
    // Nothing may scroll during the drag: dnd-kit counts a scroll of the list as
    // a move of the dragged item. Cypress scrolls to the element before each
    // trigger() by default, hence scrollBehavior: false. dnd-kit itself scrolls
    // when the pointer gets near the top or the bottom of the screen: a target
    // that far from the dragged row fails the position check at the end.
    moveVoteItem(fromPosition, toPosition) {
        const getRows = () => cy.get('li[data-testid=VoteItem]')
        const getHandleCenter = (row) => {
            const { left, top, width, height } = row
                .querySelector('button[aria-label="drag to reorder"]')
                .getBoundingClientRect()
            return { clientX: left + width / 2, clientY: top + height / 2 }
        }
        const triggerOnHandle = (eventName, options) =>
            this.getHandle(fromPosition).trigger(eventName, {
                eventConstructor: 'PointerEvent',
                isPrimary: true,
                button: 0,
                scrollBehavior: false,
                ...options,
            })

        getRows().then(($rows) => {
            const draggedRow = $rows[fromPosition]
            draggedRow.scrollIntoView({ block: 'center' })
            const target = getHandleCenter($rows[toPosition])
            const getListTop = () =>
                draggedRow.parentElement.getBoundingClientRect().top
            const listTop = getListTop()

            triggerOnHandle('pointerdown')
            // The drag started: a copy of the row follows the pointer
            getRows().should('have.length', $rows.length + 1)
            // A real press then moves the focus to the handle, without scrolling:
            // trigger() does not move it, and focus() of Cypress may scroll
            this.getHandle(fromPosition).then(($handle) => {
                $handle[0].focus({ preventScroll: true })
            })

            triggerOnHandle('pointermove', { ...target, force: true })
            // The dragged item is over the target row, which makes room for it
            getRows()
                .eq(toPosition)
                .should(($row) => {
                    expect(getHandleCenter($row[0]).clientY).not.to.be.closeTo(
                        target.clientY,
                        1
                    )
                })
                .then(() => {
                    expect(getListTop(), 'list not scrolled').to.equal(listTop)
                })

            triggerOnHandle('pointerup', { force: true })
            // The copy is gone, the item is at its new position and the rows
            // stopped moving
            getRows().should(($newRows) => {
                expect($newRows).to.have.length($rows.length)
                expect($newRows.index(draggedRow)).to.equal(toPosition)
                for (const row of $newRows) {
                    expect(getComputedStyle(row).transform).to.equal('none')
                }
            })
        })
    }

    changeVoteItemType(position, from, to) {
        cy.get('li[data-testid=VoteItem]').eq(position).contains(from).click()

        cy.contains('ul[role=listbox] li', to).click()
        // Closing, the menu still covers the list and moves the focus back
        cy.get('ul[role=listbox]').should('not.exist')
    }

    reset() {
        cy.contains('Reset').click()
        cy.get('body').should('contain', 'Are you sure to reset')
        cy.get('div[role=presentation]').contains('Reset').click()
    }

    clickOnAdditionalLangTip() {
        cy.contains('p a', 'Settings').click()
    }
}
