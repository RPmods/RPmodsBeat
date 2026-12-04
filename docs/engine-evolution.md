# Engine Evolution — migration contract

Status: first foundation PR, still Alpha 0.36 in production. Target Alpha 0.40 only after acceptance.

## Invariants
- GitHub Pages distributes static assets. No persistent Node server on Pages.
- Firebase matchmaking, identity, profiles, room protocol and result sync retain their present API and rules. Local device judges timing and calculates score, including online play. Preserve note events, chart IDs, replay semantics, inventory IDs and balance.
- Render timing is separate from musical time. No GPU-dependent score, note window or speed changes.
- No deployment until all CI suites pass and a real desktop/mobile visual review is complete.

## Sequence
1. Automatic render selection: remove manual Pixi toggles and migrate obsolete settings. Probe GPU capability; notes use the existing tested PixiJS backend or existing DOM fallback. Keep production rigid Canvas sprites; do not activate legacy deformable mesh as an optimization. Diagnostic mesh can still be tested explicitly.
2. Winter art pipeline: replace all five full outfits using individual original-character references, not pasted heads or polygon-cropped accessories. Author each at native HD resolution; align to the original neutral sprite's head silhouette, face landmarks, neck and foot baseline without nonuniform scaling. Preserve fixed cosmetic ownership and locked hair/eyes/accessories. New art staged separately until all five pass review.
3. Shared 2D sprite renderer: evaluate a single Pixi scene with rigid sprites and a Canvas fallback. Keep neutral and authored expression/pose frames; separate animation from render backend. Avoid per-actor WebGL contexts and mesh deformation. Keep current engine until frame and input parity is measured.
4. Extract clock/input/judgement, scene lifecycle, asset loader and online adapter into modules with golden trace tests. Adopt TypeScript/Vite incrementally in a separate build target; keep relative Pages asset paths and rollback artifact. Preserve audio clock authority and existing media-cache behavior while improving budget and cancellation.
5. Validate scenes, progressive resources and real device performance. Publish only after migration, score parity and storage/network compatibility pass.

## Winter art acceptance
Character IDs: ruby (Wizz), neko (Keeylongas), guizz (GizzMurdock), meli (Meli), zomby (Zombyexx).
- Source: separate full-body illustration for each artist, at least 1536×1536 native where possible; transparent alpha and matching original line/shading style. A low-resolution sheet enlarged to 1536 is not accepted as native HD.
- Runtime: standard 768 and HD 1536 variants made from the same master; original square coordinate frame, consistent center, original body/face scale and floor baseline (verify against original base). No per-frame resizing. Use lossless/quality-checked WebP with transparent edges. Inspect over dark and light backgrounds at 100% and 200%.
- Draw hats, hair, glasses, ornaments, raven and garment together. No combining incompatible heads and hats, no overlapping old/new headwear, no visible polygon cuts, no ghost fragments, no blurry clothing.
- Motion: neutral, idle, left/right/up/down, holds, victory/defeat, miss/perfect and expressions. Use properly authored complete pose/expression images or artist-specific rigid attachments with intentional overlap and matching landmarks; never copy face masks from unrelated art. Keep each costume identity consistent across all frames. Preserve current pose timing and existing normal skins.
- Acceptance: side-by-side against original character and prior skin, same preview bounds in lobby, gacha, closet, gameplay and results. Compare feet and eye landmarks, alpha border, texture tier and frame transitions; manually check seams and face during movement. Test all five in desktop/mobile, not only ruby and meli. Do not enable new art until all five pass.

## Targets (not measured results)
Desktop target 60 FPS / 16.7ms per frame; mobile target 60 where sustainable, graceful quality reduction without score changes, 30 FPS compatibility minimum on supported low-tier test devices. Compare frame-time percentiles and input-to-judgement traces, not average FPS alone. Monitor WebGL loss/recovery, cold/warm loads, decoded textures and 5v5. Keep user video preferences and accessibility. Budget compressed assets before deployment and inspect Pages usage, Firebase operations and bandwidth against the current plan.

## Rollback
Keep production main unchanged until CI; each phase isolated in a PR. Do not delete prior art or mutate Firebase schema as part of visual changes. An incompatible new build must be reversible without player data migration.
