---

title: Create an event
description: The steps to create an event, its id, and where its talks come from.
---

[Sign in to the admin](/admin/) with Google, GitHub, an email address or a phone number, then choose **Create a new event**. With an email address, first open the link we send you to verify it.

## 1. Name and id

The id is the end of the address of your event: `openfeedback.io/<id>`. OpenFeedback suggests a random one. To choose yours, type the name of the event first, then select the id below it.

- It has at least 3 characters: lowercase letters, digits and dashes.
- It must not be taken by another event.
- **You cannot change it later**, and it is in your QR codes.

The id is not a password. A short one is easy to read, and easy to guess.

## 2. Where the talks come from

You cannot change this choice later.

| Choice                              | When                                                      | Talks can be edited in OpenFeedback |
| ----------------------------------- | --------------------------------------------------------- | ----------------------------------- |
| **OpenFeedback Database (default)** | You type the talks, or use the [API](/help/api/)          | Yes                                 |
| **Import a JSON file**              | You have a file with all the talks                        | Yes                                 |
| **JSON API URL**                    | Your website publishes a JSON file which stays up to date | No, at the source                   |
| **Hoverboard v2 Firestore**         | Your website uses Hoverboard v2                           | No, at the source                   |

The [JSON format](/help/json-format/) is the same for a file and for a URL.

If you create the event from an [organization](/help/organizations/), keep **Use organization settings** on. It copies the theme, the voting form and the languages. Without it, the event is not part of the organization.

## 3. Vote dates and theme

In **Event & Theme**:

- Add the logo, the favicon and the colors of the event.
- Add the link of your schedule.
- Turn on **Restrict voting open/close date** to choose when people can vote. Leave a few days after the event.

In **Settings**:

- Add the other languages of the voting form.
- Hide the results of a talk until people have voted and open it again, or keep the [comments private](/help/comments/).

## Delete an event

**Settings**, then **Delete event**. It deletes the talks, the votes and the images. It cannot be undone, so [export the results](/help/results/) first.
