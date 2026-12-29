# Contributing

Contributions, issues and feature requests are very welcome. If you are using this app and fixed a bug or improve it, please consider submitting a PR!

You can contact other contributors on Gitter or ping me at Twitter

If you want to contribute you must read and accept our [Code of Conduct](https://github.com/HugoGresse/open-feedback/blob/main/docs/CODE_OF_CONDUCT.md)

## Guidelines

### General guidelines

-   The `main` branch is where new features are merged. Each merge deploys the app and the website.
-   Make every change, hotfixes too, in its own branch from `main`.
-   Organize your commit as you wish. They will be squashed upon merging.

### Adding new feature

Ideally you should talk about it on [Gitter](https://gitter.im/open-feedback) with other contributors or open a suggestion issue on [GitHub](https://github.com/HugoGresse/open-feedback/issues).

_To learn React, check out the [React documentation](https://react.dev/)._

## Website and documentation

The home page, the documentation and the legal pages are in `website/`, made with [Astro](https://astro.build) and [Starlight](https://starlight.astro.build). They have their own dependencies: `npm ci --prefix website`.

-   `npm start --prefix website` shows the website while you edit it, on `localhost:4321`.
-   `npm run build` builds the app, then the website, in the same `dist` folder. Firebase Hosting serves both, see the rewrites of `firebase.json`.
-   `npm test --prefix website` checks the last build: links, paths, API reference.
-   Events and pages share the same domain. A new page at the root needs its name in `functions/src/helpers/reservedEventIds.ts`, after checking that no event uses it.
-   The pages with `draft: true` are only in the previews of the pull requests.

The [API reference](https://openfeedback.io/help/api/) and [llms.txt](https://openfeedback.io/llms.txt) come from the schemas of the routes. After changing a route, update them from `functions/`, and commit the file it writes:

```sh
npx vitest run src/api/openapi.spec.ts -u
```

## Testing

### Setup and run test

1. Create a `.env.test.local` based on the `.env` file and set `VITE_EMULATORS` to `true`. The emulators run with its `VITE_PROJECT_ID`: the functions only count the votes of that project.
2. `npm ci && npm run build` in `functions`: the emulator runs the last build
3. `npm run cy:start` start the build with test env
4. `npm run cy:open` open cypress
5. Run the test within the Cypress console

The specs of `cypress/e2e/website` read the website on the Hosting emulator: run `npm run build` first.

## Bundle size

Voters often open the feedback app on a phone, on a conference network: keep what it downloads small.

-   `npm run size` builds the app and prints the JavaScript each app downloads for its first page (entry and route chunks, gzip and brotli). CI fails when the feedback app goes over its budget (`.github/workflows/build.yml`).
-   `npm run analyze` writes `build/analyze/stats.html`, a treemap of every chunk, to find what grew.
