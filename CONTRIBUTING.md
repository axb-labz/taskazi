# Contributing to Taskazi

Thank you for wanting to help. Taskazi is free software under the AGPL-3.0 (see [LICENSE](LICENSE)). By contributing you agree that your contribution is licensed the same way.

## Before you start

- Read [docs/README.md](docs/README.md) for the technical references.
- For a change to how the board behaves, update the relevant technical reference and add a user-facing changelog entry when appropriate.
- For a larger change, open an issue to talk it through before you write the code.

## Setting up

You need Node.js 22.13 or later. Node 24 is what CI and the container use (`.nvmrc` names it).

```sh
npm ci
npm run dev        # the API on 127.0.0.1:4179 and the web app on 127.0.0.1:5173
```

The API keeps the board in `TASKAZI_DB`, or in `data/taskazi.sqlite` when that is unset. While you develop, point `TASKAZI_DB` at a throwaway file, never at a real board.

## Checking your change

```sh
npm run verify        # formatting, lint, type checks, tests, build
npm run test:coverage # tests with the coverage floors
```

Both must pass. Add a test for every behaviour you change, and for a bug fix, write the failing test first. The floors in `vite.config.ts` are set just under today's numbers: raise them when your change raises coverage; never lower them to make a change pass.

## Commits and sign-off

Sign off every commit to say you wrote it, or have the right to submit it, under the AGPL-3.0 (the [Developer Certificate of Origin](https://developercertificate.org/)):

```sh
git commit -s -m "Describe the change"
```

The sign-off is a `Signed-off-by:` line with your name and email. Commits without it cannot be merged.

Write the subject in the imperative and keep it under about 70 characters. Explain why in the body.

## Pull requests

- Keep a pull request to one change.
- Say what changed and why, and how you checked it.
- Update the documents a change touches: `docs/API.md` for routes, `docs/DOMAIN.md` for rules, and `CHANGELOG.md` under _Unreleased_ for anything a person using Taskazi would notice.
- Continuous integration runs the same checks. A pull request is ready when they pass.

## AI assistance

AI tools are welcome, and so is their output, under the same rules as anything else. You are responsible for every line you submit: read it, run the checks, and be able to explain it. Say in the pull request if an AI tool wrote most of the change.

## Conduct

Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).
