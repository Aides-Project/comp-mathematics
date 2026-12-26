# Mathematics

## Overview

Mathematics is an offline calculator for exploring real functions and small sets of data in Aides. Plot two curves to see where they meet, or estimate the signed area under a curve over a chosen interval. Results are numerical approximations.

## Features

- Evaluate a function at a point, find real roots or estimate a definite integral.
- Compare two functions on the same graph and adjust a parameter with a slider. The host displays formulas using its restricted TeX subset, generated from the parsed expressions.
- Plot up to 256 decimal pairs as individual points. Zoom in, inspect sampled coordinates in a table or save a PNG or CSV. The CSV includes samples, segment breaks and detected crossings.
- Open an existing `.gcx` document in Grapher on its source Mac using a separate, optional connection.

## Getting started

1. After installing Mathematics, add it to an Area. Enable **Calculations** and connect the **Functions** view to it. For the data example, connect **Scatter Plot** as well.
2. Open **Functions** and choose **Calculate** to compare the two default curves. Opening the view alone runs no calculation.
3. Adjust **Parameter a** or the interval and choose **Calculate** again. Clear the optional **g(x)** field for a single curve. Only the plot mode uses **g(x)**.

## Examples

### Preview a calculation in Chat

After granting Agent access to **Calculations**, ask in Chat, “Compare sin(x) and cos(x) from 0 to 2*pi.” The read-only card shows formulas, approximate values and a sampled plot. It uses up to 47 original points across the plotted series and keeps breaks between segments. Scatter previews preserve the data range on both axes. Use **Functions** or **Scatter Plot** for a full calculation. Opening a card does not recalculate or launch Grapher.

### Compare two curves

With `f(x) = a*sin(x)`, `g(x) = cos(x)` and `a = 1`, use `0` and `2*pi` as the interval bounds. The graph marks crossings at approximately π/4 and 5π/4 on the x-axis.

### Estimate an integral

Select **Integrate f over the interval**, enter `x^2` for **f(x)** and set the interval from `0` to `1`. Choose **Calculate**. The estimate should be close to one third.

### Plot data points

In **Scatter Plot**, enter one pair per line and choose **Plot Points**. These five points lie on a parabola.

~~~text
-2, 4
-1, 1
0, 0
1, 1
2, 4
~~~

### Notation

Use explicit multiplication, parentheses, decimal or scientific literals, constants `pi` (`π`) and `e`, variables `x` and `a`, and `+ - * / ^`. Powers require integers from −16 to 16. The functions are `sin`, `cos`, `tan` (radians), `sqrt`, `abs`, `ln` and `exp`. Multiplication and division group left to right. Power groups right to left and precedes unary minus.

## Requirements

Use Aides 0.8.3 or later with the native v4 renderer, `plotView` version 1, `chatSummary` version 1 and the Apple files capability (version 1). No external account is required. Opening a document also requires Grapher and a local copy of the file on the selected Mac.

### Numerical limits

- Expressions allow 192 characters, 96 tokens, 16 levels of parser recursion and tree height 12. Constant bounds and evaluation points allow 64 characters each and absolute values up to 1,000,000. The minimum interval width is 10⁻⁷. Parameter a ranges from −10 to 10. Intermediate magnitudes may not exceed 10¹². Trigonometric inputs are limited to ±1,000,000.
- Each call allows 200,000 expression node visits inside the host's independent memory, CPU, elapsed time and cancellation limits. No partial numerical result is returned on budget exhaustion.
- Each function uses 161 samples. Conservative interval checks break uncertain segments and reject integration over them. They can leave gaps even when an expression has a removable singularity. Zooming a chart changes the visible region. Narrow the calculation bounds and run again for finer sampling.
- Real roots and intersections are isolated sampled zeros and continuous sign changes refined by at most 56 bisections, with absolute residual at most 10⁻⁸ and 64 markers per call. An empty result means no root detected at this resolution. Tangencies between samples and tightly grouped crossings can be missed. Coincident sampled runs are flagged separately.
- Definite integrals use adaptive Simpson quadrature with depth up to 36 and an absolute error target of 10⁻⁸. The reported local differences estimate quadrature error before display rounding. Result labels show up to nine significant digits. Numerical outputs and CSV coordinates retain their full floating point precision. Summation is compensated. Symmetric bounds combine values at opposite points before quadrature. An input, product, quotient or power that underflows to zero is rejected. Floating point roundoff, sharp features and aliasing can affect accuracy. No estimate proves an exact bound.

## Permissions

The Functions and Scatter Plot views can use **Calculations**. If you also allow Agent access, you can request a calculation in Chat. The calculation itself runs in an isolated Aides runner without child operations, storage, network or system access. It cannot call **Grapher Documents** or convert plots into `.gcx` files.

To open an existing file, connect **Grapher Documents** separately to **Open in Grapher**. Only the view can request file actions. Select a single local `.gcx` file when possible. Selecting a folder lets the view list metadata for its contents. The host checks the selected file and its current version. No script reads the document or constructs a path.

Check the file and source Mac before confirming the request. Grapher may come to the foreground. For a cloud-only file, download it separately on that Mac first. If access was revoked or the file changed, select it again. If the outcome is uncertain, check Grapher before repeating the request.

## Development

Use Node.js 24.12 or newer. Set AIDES_COMPONENT_CLI to the absolute path to cli/index.mts in a checkout of Aides-Project/components at the reviewed workflow revision. Run these commands from this repository.

~~~sh
node "$AIDES_COMPONENT_CLI" publication check --version 1.1.0
node "$AIDES_COMPONENT_CLI" inspect
node "$AIDES_COMPONENT_CLI" validate
node "$AIDES_COMPONENT_CLI" locales
node "$AIDES_COMPONENT_CLI" test
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts.json
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts-grapher.json
node --test 'test/**/*.test.{js,mjs,cjs,ts,mts,cts}'
node "$AIDES_COMPONENT_CLI" package
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
~~~

Set AIDES_COMPONENT_RUNNER to an absolute debug AidesComponentRunner path to rerun the numerical tests inside QuickJS. With the same environment run `node test/cancel.mjs` for an isolated cancellation and recovery test. Use synthetic data only.

With AIDES_DEBUG_SERVER set to a compatible disposable debug AidesServer executable, test install, grant, action and removal for both offline pages.

~~~sh
for sample in compare scatter; do
  node "$(dirname "$AIDES_COMPONENT_CLI")/isolated.mts" dist/*.zip "test/fixtures/$sample.json"
done
~~~

The ZIP is for isolated testing. Production installations use the signed Aides catalog only. Official GitHub Releases document changes and carry no component packages.

## Contributing

Read the [contribution guide](CONTRIBUTING.md) and [development checklist](AGENTS.md). Include a synthetic regression case and update the [changelog](CHANGELOG.md) for behavior changes.

## License

[MIT](LICENSE). Retain the copyright and permission notice in copies.
