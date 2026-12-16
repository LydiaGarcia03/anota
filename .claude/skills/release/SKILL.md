---
name: release
description: Checks, versions, commits and pushes Anota to main, which deploys it to GitHub Pages.
disable-model-invocation: true
---

# Release

1. Run `git status` and `git diff`. Tell User, in Portuguese, what will be published. Stop if there is anything unexpected, a secret or a real note of hers.
2. Run `npm run lint` and `npm run build`. Stop on any error.
3. Bump the version: `npm run version:minor` for a new feature, `npm run version:patch` for fixes and small changes. Skip it when only documentation changed. Major only when User says so.
4. Update `docs/roadmap.md` if an item was finished.
5. Commit with a clear English message, without Claude as author or co-author.
6. Push to `main` and give User the link to the deploy: https://github.com/LydiaGarcia03/anota/actions
