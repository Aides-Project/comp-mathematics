# Mathematics development

Read README.md, the v1 manifest, connector schemas and synthetic tests first. Keep the stable package ID, license and aligned shared workflow revisions. Use the same reviewed tools for validation and packaging. Only runtime assets belong in component/.

- Keep math pure and offline. Parse a closed grammar. Never execute expression text or pass it to a renderer as code. Bound input, depth, work and output. Cover valid and rejected expressions, discontinuities, numerical accuracy and cancellation on the real runner.
- Keep file actions in their own host connector. Never add a script read or a path input to bypass source selection. Use a disposable workspace and synthetic files for integration tests. Production accepts the signed official catalog only.
- Keep English complete and Simplified Chinese aligned. Use stable locale keys. Test native controls, narrow layouts, keyboard alternatives, permission denial and stale results on a compatible debug host.
- Include tests and update the changelog for behavior changes. Never push, sign, publish or change access as a side effect of testing.
