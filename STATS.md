# How the dashboard is built

The images and the text block in the [README](./README.md) are generated from [data/profile.json](./data/profile.json) and [data/history.json](./data/history.json). Dates use UTC.

## Stars and forks

The [collector](./scripts/lib/github.mjs) adds up stars and forks over every public repository owned by `aloktripathi1`. It skips forks of other projects, archived repositories and this profile repository. Every page of results is read.

## Growth

`data/history.json` keeps one row per day, up to a year. Growth is the current star total minus the total from the oldest saved day inside the last 30 days. The label says how many days that covers, so while the history is short it reads "in 4 days" rather than pretending to be a month. Until a second day exists, the chart is replaced by a short note.

## Featured projects

The projects listed in `featured` in [config/profile.json](./config/profile.json), in that order. If fewer than five are listed, the most starred repositories fill the rest.

## Languages

Each repository counts once under its primary language, as GitHub reports it. The bar is the share of repositories, not of lines of code. Repositories with no detected language are left out.

## Public activity

Commits, pull requests, issues and reviews over the trailing 365 days. Only rows for public repositories count. GitHub returns at most 100 repositories per activity type, so when that limit is hit the window is split in two and the halves are added. Private repository names, titles and commit messages are never read.

## Open-source contributions

Each pull request listed in `contributionHighlights` is checked on every refresh. It appears only if it is merged, in a public repository you do not own, and authored by you. A pull request that fails the check is dropped. If GitHub is unreachable during a run, the entry from the last good run is kept.

## Rebuild and refresh

Node 20 or newer, no dependencies. `npm run verify` runs the tests and renders from the saved data. `npm run update` fetches fresh data and needs a token in `GH_TOKEN` or a signed-in GitHub CLI. The [update workflow](./.github/workflows/update-profile.yml) runs every six hours and on demand. GitHub can delay scheduled runs and cache images.
