# evanlitchfield.com

Three React + TypeScript + Vite apps built from one repository.

| App | Folder | Local address | Start with |
|---|---|---|---|
| evanlitchfield.com | `src/site` | http://localhost:5173 | `npm run dev` |
| admin.evanlitchfield.com | `src/admin` | http://localhost:5174 | `npm run dev:admin` |
| friendlyfire.evanlitchfield.com | `src/friendlyfire` | http://localhost:5175 | `npm run dev:friendlyfire` |

Code used by more than one app is in `src/shared`. Content shown before Evan's first save is in
`src/shared/placeholders`.

Requires Node 24. Run `npm ci` once, then `npm run check` to lint, test, and build everything
into `dist/`.

Pull requests run the checks. Pushing to `main` also deploys to the live site.
AWS instructions are in [docs/aws-setup.md](docs/aws-setup.md).

This repository is public: never commit secrets, email addresses, AWS account numbers, the
resume PDF, or game source files.
