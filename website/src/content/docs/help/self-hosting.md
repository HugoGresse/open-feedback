---

title: Host it yourself
description: Install your own OpenFeedback on Firebase, configure it, and deploy it.
---

OpenFeedback runs on Firebase: Hosting, Firestore, Authentication, Storage and Cloud Functions. Cloud Functions need a Firebase project on the pay-as-you-go plan (Blaze).

The code is under the [GNU Affero General Public License, version 3](https://github.com/HugoGresse/open-feedback/blob/main/LICENSE.md): if you change it and let people use it, you have to give them your code.

## What you need

- Node.js 24 (the version is in `.nvmrc`) and npm
- Java 21 or later, for the Firebase emulators
- A project in the [Firebase console](https://console.firebase.google.com)

## Get the code

```sh
git clone https://github.com/HugoGresse/open-feedback.git
cd open-feedback
npm ci
npm ci --prefix functions
npm ci --prefix website
```

## Configure Firebase

1. Create a Firestore database. Keep the locked mode: the deployment sends the rules.
2. In Authentication, turn on **Anonymous** for the voters, and at least one method for the admin: Google, GitHub, email and password, or phone.
3. Turn on Storage, for the logos and the photos.
4. Add a web application to the project, to get its configuration.
5. Copy `.env` to `.env.production.local`, and fill it in.

| Variable                                                                                                        | Content                                                                                              |
| --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `VITE_APPID`, `VITE_API_KEY`, `VITE_AUTH_DOMAIN`, `VITE_DATABASE_URL`, `VITE_PROJECT_ID`, `VITE_STORAGE_BUCKET` | The configuration of the web application                                                             |
| `VITE_EMULATORS`                                                                                                | `false`. The value of `.env` is `true`                                                               |
| `VITE_MEASUREMENT_ID`                                                                                           | Google Analytics. Leave it empty to not use it: OpenFeedback does not ask visitors for their consent |
| `VITE_RECAPTCHAV3_SITE_KEY`                                                                                     | reCAPTCHA v3, for the contact form. Without it, the page has no form                                 |
| `VITE_SMALL_CHAT`                                                                                               | Address of the script of a [Smallchat](https://small.chat) support chat. Empty for none              |
| `VITE_OPEN_SPONSORS`                                                                                            | Address of a list of sponsors. Empty for none                                                        |
| `VITE_API_DOCS_URL` | Address of the API documentation, linked in the admin. Empty for the one of openfeedback.io |

These values are public: they are in the pages sent to the browsers.

## Configure the functions

Create `functions/.env.<your project id>`. This file holds secrets: git ignores it, do not commit it.

| Variable                                       | Content                                                |
| ---------------------------------------------- | ------------------------------------------------------ |
| `APP_ENV`                                      | `production`                                           |
| `APP_URL`                                      | Address of your site, used in the emails               |
| `APP_CONTACTEMAIL`                             | Who gets the messages of the contact form              |
| `APP_RECAPTCHAV3SECRET`                        | The secret of reCAPTCHA v3                             |
| `MAILGUN_KEY`, `MAILGUN_DOMAIN` | [Mailgun](https://www.mailgun.com), to send the emails |
| `MAILGUN_API` | The full address, such as `https://api.eu.mailgun.net/v3/<your domain>/messages` |
| `OPSGENIE_KEY` | Opsgenie, to be told about errors. Optional |
| `OPSGENIE_API` | The address without a path, such as `https://api.eu.opsgenie.com` |

Without Mailgun, people can vote, but nobody can join an event or an organization by invitation, and the contact form and the reports of comments fail.

## Deploy

```sh
npx firebase login
npx firebase use --add
npm run deploy
```

It builds the application and this website, then deploys them with the rules, the indexes and the functions.

## Change what is about openfeedback.io

The home page, this documentation and the legal pages are in the `website` folder. Before you open your site to the public, change the address in `website/src/config/site.ts` and `website/public/robots.txt`, the texts, and the legal pages: they must be yours. The emails and the API also name openfeedback.io: search for it in `functions/src`.

## Run it on your computer

The emulators replace Firebase, with an example event:

1. Copy `.env` to `.env.development.local`, with `VITE_EMULATORS=true`, `VITE_PROJECT_ID=open-feedback-42` (the default of the emulators), and any value for the rest.
2. Build the functions: `npm run build --prefix functions`.
3. Run `npm run start:local`, then open [localhost:3000/admin](http://localhost:3000/admin/).

For the website, run `npm start --prefix website`, then open [localhost:4321](http://localhost:4321/).
