# Deploy ClearSquare to Cloudflare

## 1. Open the correct folder

Open PowerShell or your editor terminal in the stable GitHub checkout:

```powershell
cd C:\Users\Yash\.codex\worktrees\clearsquare-visuals\ClearSquare
git status --short --branch
git log -3 --oneline
```

The `Documents\ChatGPT\ClearSquare` checkout contains the experimental extraction branch. Use the stable checkout above for the demo/product release. At this handoff it is on `codex/visual-improvements`. Check before using these instructions on another branch.

## 2. Check and commit the intended files

Use Node.js 24. If dependencies are missing, run `npm ci` first.

```powershell
npm test
npm exec -- next typegen
npm run typecheck
git diff
```

Resolve failed checks before continuing. Stage the files belonging to your change explicitly. For example:

```powershell
git add src/features/viewer/project-plot-areas.ts
git commit -m "Display Sahyadri plot areas in R"
```

For future changes, replace that filename and message with your intended files and description. Keep `.env.local`, secrets, private PDFs and temporary files out of Git.

## 3. Push the commit to GitHub main

```powershell
git fetch origin
git log --oneline HEAD..origin/main
```

If that last command lists commits, GitHub main has work your checkout does not contain. Integrate and check it before releasing. When your branch contains the current main and the intended release work:

```powershell
git push origin HEAD:main
git rev-parse HEAD
```

This pushes the current commit to main even when the local branch is named `codex/visual-improvements`. A rejected push needs reconciliation. Do not force push.

## 4. Wait for verification, then publish a release

Open [GitHub Actions](https://github.com/yash-51/clearsquare/actions/workflows/cloudflare.yml). Wait for the main push run for your commit to finish successfully.

Then open [New release](https://github.com/yash-51/clearsquare/releases/new). Choose a new unique tag such as `v2026.12.15-sahyadri-r-areas`, target `main`, enter a title and short description, and click **Publish release**. Use a normal release with the prerelease option cleared.

## 5. Confirm Cloudflare deployment

Return to Actions and open the new release run. Both **verify** and **deploy** must succeed. The deploy job builds the Next.js app with OpenNext and uploads it to the existing Cloudflare Worker using `wrangler.preview.jsonc`.

Open [clearsquare.in](https://clearsquare.in), reload the affected map and check the changed behavior. An earlier browser tab may still have old JavaScript loaded.

Pushing code runs verification. Publishing the GitHub release triggers production deployment. Saving files or running the local server alone does not deploy them.

## Services and separate publishing

GitHub Actions already reads its public Supabase settings from repository variables and the Cloudflare token from an Actions secret. Server secrets stay in Cloudflare settings. No key needs to be pasted into these commands for a normal release.

Application deployment and publishing a project layout are separate actions. Layout, assets and placement are saved in Supabase through the admin app. Use the project's publication screen when intentionally making a new edition public. A code release does not automatically apply SQL migrations. Review and apply required migrations separately before deploying dependent code.

The admin/developer management-map visibility controls discussed in chat are still a proposal. They are not part of the R-area release.
