# Angular 22 Rewrite Prompt

Rewrite the entire Angular application in this repository using Angular 22. Implement the changes in the existing workspace; do not stop after proposing a plan. Modernize the UI and simplify the code while preserving all working features and leaving data access unchanged.

NON-NEGOTIABLE: DO NOT CHANGE DATA ACCESS
- Treat existing API clients, data services, repositories, auth interceptors, caching/data-fetch logic, backend code, and database code as read-only. Keep endpoints, HTTP methods, query parameters, headers, payloads, response models, auth/session behavior, and backend calls unchanged.
- Reuse the existing services. Adapt data for display only in the UI, without changing API contracts, business rules, validation, or permissions. Preserve routes, deep links, and query parameters. Do not substitute mock data in production paths.
- If a protected file imports Angular Material, or upgrading Angular requires changes to protected code, do not silently edit it or pretend both requirements were met. Continue independent work and report the exact conflict for approval.

1. AUDIT AND BASELINE
Map all screens, routes, lazy imports, shared components, API entry points, role-based flows, styles, dependencies, and tests. Capture baseline build/test results and representative read/write flows before changing them. Use the official Angular Update Guide and compatibility matrix for Angular 22. If an upgrade is needed, migrate one major at a time as applicable and separate framework changes from UI changes. Preserve the existing package manager and unrelated work.

2. REWRITE THE UI WITH NATIVE CONTROLS
- Use semantic HTML, native form controls, and shared SCSS. No Angular Material: remove its components, directives, icons, themes, styles, imports, and package references when unused. Do not replace it with another UI component suite. Use native controls such as button, input, select, textarea, table, and dialog. Keep Angular CDK only if independently required, outside the UI rewrite, and document why.
- Build a consistent visual system with readable typography, clear primary actions, generous touch targets, and accessible contrast. Prefer a light blue palette, a sticky top bar, and no permanent sidebar unless the existing workflow needs one.
- Design mobile-first: single-column forms on phones, wider layouts on tablets and desktops. Give dense tables an accessible scroll region or a compact view that preserves essential columns and actions. Avoid page-level horizontal scrolling. Handle long names and labels without clipping.
- Preserve keyboard navigation, visible focus, labels, focus return after dialogs, and accessible validation. Provide clear loading, empty, error, and success states. Failed loads must not look like empty results, and a save is not confirmed until the existing service confirms it.

3. SIMPLIFY AND OPTIMIZE
Use Angular 22 practices where they improve the code: standalone UI components, built-in template control flow, route-level lazy loading, and signals for local UI state where useful. Keep the existing service APIs and RxJS behavior. Consolidate duplicated UI and styles, track list rows by stable IDs, and eliminate unnecessary renders or duplicate requests introduced by the UI. Avoid broad architecture changes without evidence of benefit.
Remove unused components, templates, styles, assets, and dependencies only after checking route configs, lazy and dynamic imports, registries, external entry points, and tests. Keep anything whose usage is uncertain and report it. Run checks after each feature batch.

4. VERIFY BEFORE HANDOFF
- Run the production build, type checks, lint, and tests supported by the repo. Add focused regression tests where needed. Do not disable tests or relax compiler settings to make the build pass.
- Compare representative requests and business outcomes against the baseline using seeded test data or mocks in tests. Verify login/logout, protected routes, deep links, key read/write flows, validation, and failures. If this is PRx.Care, use fictional patients only and verify that switching patient or clinic does not display stale data.
- Check key screens at 360, 768, 1024, and 1440 px and with keyboard-only interaction. Compare production bundle size before and after where measurable. Confirm the app is on Angular 22, search for remaining Material references, and inspect the diff to verify protected data-access files were not changed.
- Finish with a summary of screens migrated, components/dependencies removed, checks run and results, any remaining Material references or blockers, and exact commands to reproduce the checks. Do not deploy or modify production data.

Official references: [Angular version compatibility](https://angular.dev/reference/versions) · [Angular Update Guide](https://angular.dev/update-guide).
