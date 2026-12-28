# For agents

Bot Studio is an npm package, `@diagonal-hq/bot-studio`: robot avatars drawn from a name, and an editor for them, as web components in plain TypeScript. Read [CONTRIBUTING.md](CONTRIBUTING.md) before changing anything: it has the setup, the layout and the rules a change must keep.

- `npm test` builds and runs every test, in Node and in Chrome. Run it before you commit.
- `dist/` is built, and isn't in git. Edit `js/src/`.
- Never change what a name draws in recipe version 1, or everyone's bots change. If the test "version 1 never changes" fails, the change is wrong, not the test.
- The README lists every option, state and size, and tests check it. Update it along with the code.

## Cutting a release

Only when the user asks for a release. npm never lets a version be published twice or replaced, so don't release to try something out.

1. **Be on `main`**, up to date, with everything committed.
2. **Choose the kind** from the commits since the last tag: `git log $(git describe --tags --abbrev=0)..HEAD --oneline`

   | Kind | For | From 0.4.0 |
   | --- | --- | --- |
   | `patch` | Fixes, and nothing else changes for the people using it | 0.4.1 |
   | `minor` | New features. Before 1.0, breaking changes too | 0.5.0 |
   | `major` | Breaking changes from 1.0 on. Going to 1.0 is the user's decision | 1.0.0 |

   With only documentation or tooling changed, there is nothing to release: say so.
3. **Rehearse it.** This runs the tests and changes nothing:

   ```sh
   npm run release -- patch --dry-run
   ```

4. **Release it.** This sets the version in `package.json`, the lockfile and the README, runs the tests, commits, tags and pushes:

   ```sh
   npm run release -- patch
   ```

5. **See it through.** The tag starts the Publish action, which tests again and publishes to npm. Wait for it, then check npm, which can take a few minutes to show a new version:

   ```sh
   gh run list --workflow publish.yml --branch v0.4.1   # the new tag
   gh run watch <run id> --exit-status
   npm view @diagonal-hq/bot-studio version
   ```

6. **Report** the version, what changed in it, and whether npm has it.

### When it goes wrong

- **The script stops:** it says why, and nothing was pushed. Fix that and run it again.
- **The action's tests fail:** nothing was published. Fix it on `main` and release the next patch. Don't move or delete a tag that was pushed.
- **The publish step fails on permission:** npm's trusted publisher isn't set up, or has lapsed. A maintainer adds it in the package's settings on npm, as CONTRIBUTING.md describes. Then run it again: `gh run rerun <run id> --failed`. Never work around it with a token, or by running `npm publish` yourself.
- **A bad version was published:** release a fix as the next patch. Unpublishing or deprecating is the user's decision.
