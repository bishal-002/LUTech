# LUTech — Safe Contribution Workflow

This section covers branch hygiene and safe change practices. Documentation changes are preferred for Phase 5; source code changes require repository owner coordination.

1. Install backend and frontend dependencies separately.
2. Create `.env` files from `.env.example`; never commit real values.
3. Verify locally with `npm run dev` (backend) and `npm run dev` (frontend).
4. Lint frontend: `cd frontend && npm run lint`.
5. Do not run migrations, bootstrap scripts, or write-capable probes against production without a verified backup and explicit operational approval.
6. Submit changes for review; the repository owner commits and pushes.
7. Stage only documentation changes unless authorized for code changes.
8. Do not create or switch branches, force-push, or rewrite shared Git history.