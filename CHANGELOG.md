# Changelog

## 1.1.0

### Added

- Inspect formulas, approximate values and sampled curves or scatter points in Chat after an authorized calculation. This version requires Aides 0.8.3 with chat summaries.
- Keep curve breaks and scatter ranges in the preview. Opening a Grapher document still requires a separate selection and confirmation.

## 1.0.0

### Added

- Evaluate expressions, compare curves, find roots and estimate definite integrals offline. Adjust a parameter and recalculate to see how the graph changes.
- Plot up to 256 points, inspect samples in a table and save a PNG or CSV. The native Functions and Scatter Plot views support English and Simplified Chinese.
- Connect Grapher Documents separately to open an existing `.gcx` file on its source Mac after confirmation.

### Improved

- Keep full floating-point precision in the results while shortening labels for narrow windows.
- Reduce cancellation in definite integrals and reject inputs, products, quotients and powers that underflow to zero.
