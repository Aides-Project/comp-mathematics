# Writing

This Aides component edits a supplied paragraph. Test Edit prose in a disposable debug workspace, enable it in one Area and select it in a Chat. Try the synthetic paragraph in [the fixture](test/fixtures/edit.json). The Skill needs no network, script or file permission.

## Develop a component

Create a repository with **Use this template**. Clone the generated repository and use Node.js 24.12 or later for development. Read [AGENTS.md](AGENTS.md) for the full checklist. Keep all runtime files under component/ and all development files outside it.

~~~sh
git clone https://github.com/Aides-Project/components.git .aides-tools
git -C .aides-tools checkout --detach "$(awk -F@ '/uses: Aides-Project/{print $2}' .github/workflows/check.yml)"
export AIDES_COMPONENT_CLI="$PWD/.aides-tools/cli/index.mts"
node .aides-tools/cli/index.mts inspect
node .aides-tools/cli/index.mts locales
node .aides-tools/cli/index.mts validate
node .aides-tools/cli/index.mts test
node --test 'test/**/*.test.{js,mjs,cjs,ts,mts,cts}'
node .aides-tools/cli/index.mts package
node .aides-tools/cli/index.mts verify dist/*.zip dist/*.sha256
~~~

For this example the output is dist/writing-1.0.0.zip. Inspect and install the final ZIP in an isolated workspace before tagging a version. See [the public specification](https://github.com/Aides-Project/components/tree/f2e094764acd8a3b23902e90431e4d6588d29020/specifications/v1) for capabilities and package limits.

### Prepare a new package

Use a clean copy of the generated repository. Keep the workflow files and
applicable license notices. Choose a stable short manifest ID. An official
repository named `comp-my-example` uses `my-example`. The repository name
alone never grants official status or access to user data.

1. Replace `component/` with your runtime entries. To start from scratch,
   run `node "$AIDES_COMPONENT_CLI" init draft my-example` in a fresh
   directory. The draft includes a starter Skill. Replace it and update the
   manifest before moving the runtime tree into place.
2. Replace the Writing test, edit fixture, README and changelog. A removable
   example consists of a folder under `examples/` and its test in `test/`.
   The pairs are `host` / `host.test.mjs`, `oauth` / `oauth.test.mjs`,
   `apple` / `apple.test.mjs` and `locales` / `localization.test.mjs`.
   Keep `test/tools.mjs` while any test imports it.
3. Add your own project tests. For each connector, put synthetic accept
   and deny cases in `test/fixtures/contracts*.json`. Run
   `node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts.json`
   for each fixture, substituting the filename. Check the runtime files with
   `validate` and review every operation and host requirement in `inspect`.
   Only the contents of `component/` belong in the ZIP.

## Publish your own component

Protect the release tag and pin the two reusable workflows to one reviewed commit. After the manifest and changelog agree, run the checks above in a clean clone. With release approval, push the matching vX.Y.Z tag. The independent release workflow verifies the draft ZIP and checksum before publishing them on GitHub. Check both assets and the commit before sharing the repository URL.

Production Aides only installs from its official signed catalog. Use local archives solely for isolated development. No Aides registry registration, signing credentials or storage accounts are needed. The official Aides catalog is reserved for verified organization repositories. A fork with the same manifest ID has its own installation, bindings and permissions.

## Component languages

Native presentation 4 requires Aides 0.8.0. Keep complete English source messages in
`component/locales/en.json`. Add a canonical language file such as `fr.json`
with the same keys. Missing translations use English. Keep IDs, option values,
paths, operation inputs, and approval details unchanged. Check coverage with
`node .aides-tools/cli/index.mts locales component` with the pinned checkout.


### Try a View and Widget

From a disposable copy with the pinned checkout, run

~~~sh
node .aides-tools/cli/index.mts add component view overview
node .aides-tools/cli/index.mts add component widget summary
cp examples/locales/zh-Hans.json component/locales/
node .aides-tools/cli/index.mts locales component
node .aides-tools/cli/index.mts preview component views/overview.json normal - zh-Hans
node .aides-tools/cli/index.mts preview component widgets/summary.json empty - en
~~~

The generated English file matches [the example](examples/locales/en.json).
The [optional translation](examples/locales/zh-Hans.json) can be partial.
Set AIDES_DESKTOP to an isolated debug executable for offline previews.
The tests use AIDES_COMPONENT_CLI from the setup above to repeat generation
and archive verification in a temporary directory.

## Contract checks

Start with the smallest entry. Native presentation 4 and host v1 operations require Aides 0.8.0 or later. Keep dataset versions separate. Consult the caller matrix in the pinned specification. Declare every script read and proposed mutation. Test missing grants, changed records, offline service and revoked access before testing a successful action. Compare both languages and empty, denied and error states. Use the inspected ZIP and checksum in a temporary debug workspace before requesting review.

Use a disposable debug AidesServer and the [isolated developer flow](https://github.com/Aides-Project/components/blob/f2e094764acd8a3b23902e90431e4d6588d29020/docs/development.md#reproduce-an-isolated-installation) for ZIP checks. Production uses only the official signed catalog.

### Try a host v1 operation

The [standalone example](examples/host/component/connector/files.json) asks for
read access to a selected directory. Its synthetic file reference and size
demonstrate the contract in the host operation matrix in
`.aides-tools/specifications/v1/README.md`.
These commands check the declarations offline. They leave the Writing Skill unchanged.

~~~sh
node "$AIDES_COMPONENT_CLI" inspect examples/host/component
node "$AIDES_COMPONENT_CLI" test examples/host/component examples/host/contracts.json
node "$AIDES_COMPONENT_CLI" package examples/host/component dist/host
node "$AIDES_COMPONENT_CLI" verify dist/host/*.zip dist/host/*.sha256
~~~

Expect one file.read operation in hostOperations, one directory resource and
eight contract cases. Only agent and view can call the example. The cases
reject other callers, arbitrary path fields and unexpected output. A valid
contract grants no access. Before using a real handler, match its exact input,
output and profile on the target host. Exercise the live grants and receipts
in isolation. Keep fixtures outside component/. Put your own declarations
under component/connector/, link them in component/component.json and add
test/fixtures/contracts.json for the shared workflow. Replace the starter
tests and remove unused examples when creating your own package.

Keep schemaVersion 1 and set minAidesVersion to at least 0.8.0 for host
operations. Use execution.version 1. The client and server must both advertise
`file` version 1 in `hostCapabilities` for this example. Check every capability
in the installation’s `hostRequirements` and request an upgrade if any are
missing or incompatible. Access still requires a separate grant.
Read the pinned schemas/v1/host.json
and sdk/typescript/index.d.ts before choosing effects, callers and resources.
Official packages with host operations require the current signed catalog.
Preserve older compatible releases for clients that cannot use the new version.

### Try a standard OAuth read

[The optional demo](examples/oauth/component) has a single native View. Its
**Read title** button sends an empty input to the host operation `items`.
Only the projected `title` string reaches the View. Opening the page or
switching languages makes no request. Delete `examples/oauth/` and
`test/oauth.test.mjs` together if you only need the Writing Skill.

Run these offline checks from the repository root after the setup above.
The pinned tools supply the synthetic service profile and independent source
record. Both stay outside the component ZIP.

~~~sh
demo=examples/oauth/component
fixtures=.aides-tools/conformance/oauth
node "$AIDES_COMPONENT_CLI" inspect "$demo"
node "$AIDES_COMPONENT_CLI" validate "$demo"
node "$AIDES_COMPONENT_CLI" locales "$demo"
node "$AIDES_COMPONENT_CLI" test "$demo" examples/oauth/contracts.json
node "$AIDES_COMPONENT_CLI" oauth "$fixtures/payload.json" "$demo" "$fixtures/source.json"
node "$AIDES_COMPONENT_CLI" package "$demo" dist/oauth
zip=dist/oauth/demo-1.0.0.zip
node "$AIDES_COMPONENT_CLI" verify "$zip" "$zip.sha256"
node "$AIDES_COMPONENT_CLI" oauth "$fixtures/payload.json" "$zip" "$fixtures/source.json"
node --test test/oauth.test.mjs
~~~

Expect one `oauth.demo` match and ten contract cases. The offline command
checks structure and source agreement only. For an end-to-end test, use the
[isolated signed mirror](https://github.com/Aides-Project/components/blob/f2e094764acd8a3b23902e90431e4d6588d29020/registry/README.md#exercise-the-oauth-mirror-offline)
with the verified ZIP, a disposable workspace and a simulated provider.
The demo has no live registration. A local import or fork cannot inherit a
trusted installation's access.

Aides 0.8.0 is the format minimum. Both ends also need compatible OAuth
support. Stop if the service is unavailable. Never request a token by hand.
Install from the isolated catalog, connect a test account, bind the
`service` resource to `demo` in one Area and grant the read. Try the button
before granting, after granting and after revocation. Only the middle
attempt should return a title. Check English, Simplified Chinese and the
English fallback. For a new service, follow the
[OAuth profile review](https://github.com/Aides-Project/components/blob/f2e094764acd8a3b23902e90431e4d6588d29020/specifications/oauth/v1/README.md)
before adapting the connector.

### Try an Apple service offline

The [lookup example](examples/apple/component) has a single **Look up**
button. A View passes one word or phrase of up to 64 characters. Only the
definition appears in the result. The synthetic cases use the input and
output of the pinned `apple.dictionary.lookup` conformance example. Check
the actual adapter's field contract before using a live service.

~~~sh
demo=examples/apple/component
node "$AIDES_COMPONENT_CLI" inspect "$demo"
node "$AIDES_COMPONENT_CLI" validate "$demo"
node "$AIDES_COMPONENT_CLI" locales "$demo"
node "$AIDES_COMPONENT_CLI" test "$demo" examples/apple/contracts.json
node "$AIDES_COMPONENT_CLI" package "$demo" dist/apple
zip=dist/apple/lookup-example-1.0.0.zip
node "$AIDES_COMPONENT_CLI" verify "$zip" "$zip.sha256"
node --test test/apple.test.mjs
~~~

Expect `hostRequirements` of `{"apple":1}`, one View-only read, 13 cases
and complete English and Simplified Chinese messages. The offline checks
need no device grant. With a compatible debug server and runner, set
`AIDES_DEBUG_SERVER` to the absolute executable path and run
`node .aides-tools/cli/isolated.mts "$zip"` to check installation,
negotiation and removal in a disposable workspace. This command never
looks up a term or requests system access.

Use `.aides-tools/specifications/v1/apple-routes.json` to choose a profile,
operation ID, action and exact effects. Read the Apple service section in
`.aides-tools/docs/development.md` before adapting the example.
Set `minAidesVersion` to at least `0.8.1` for Apple services. Verify the
client and server both support version 1 of `apple`. A specific Mac also
needs the selected service, its own binding and any required system access.

Test the live flow separately with synthetic data. Pick the source and
target in the host. Try the View before granting, after granting, while the
target is offline and after revocation. Changing the language or opening
the page must leave the term unsent. A failed lookup must never send the
term to a cloud service or try another device. Remove `examples/apple/`
and `test/apple.test.mjs` together when unused.
