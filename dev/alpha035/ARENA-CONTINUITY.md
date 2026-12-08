# Arena Continuity — deployment and repository boundaries

## Release gates
- Do not merge until Alpha checks, Spark integration and Firebase emulator checks are green.
- Verify a real desktop and a physical mobile device, including visible moving video in the song banner and replay layout.
- In Firebase Authentication > Sign-in method, enable Anonymous before testing guest access. Guest identities are stored separately from RPmods ID in the current browser session. No public database access is opened.
- Preserve the deployed Realtime Database rules. Merge only the new `rpbSparkPartyV1` node from `dev/alpha035/backend/party-rules-fragment.json` into the existing root `rules` object. Never publish the fragment alone, never replace the deployed rules with the emulator or legacy rules.
- For equipped outfits to appear on other players' seats, add `look` under `rules.rpbSparkPartyV1.$party.members.$slot` from the same fragment. It is optional for older clients. Each member shares the four equipped cosmetic fields of their active artist, and their own seat can display the look with either rules version.
- Test two different guest/account identities in separate browser profiles, same-team joining, invitation code, public queue, private mode, final result return and subsequent search. A party cannot start a format smaller than its group size. Public search waits for a compatible existing queue pointer to become available; it never overwrites an occupied queue.
- Party invites use an unlisted 12-character code; direct friend-list invitations and offline presence are not part of this implementation.
- The public Spark song catalog remains unchanged. GERA GERA PO is available locally; its added holds are estimated from existing chart gaps, not newly verified against isolated vocals. Validate by playing before treating the chart as final.

## Repository hygiene
`dev/alpha035/` is not a disposable laboratory directory. Public HTML loads its media cache, rhythm helpers, renderer, account, gacha, styles, Spark arena and party UI directly. The CI workflows also invoke the tests and emulator fixture files in that directory. `alpha035.html` is the embedded gameplay entry point for online matches. Removing those paths would break the live game.

No files have been deleted in this release. A safe cleanup requires a complete tracked-file dependency inventory, including dynamic asset paths, relative iframe URLs, CI inputs, editor exports and Pages deployment configuration. Separate runtime code and tests into clearly named directories only with updated imports and a passing full regression suite. Do not remove historical files or rewrite Git history in a gameplay update without proving they are unreachable.
