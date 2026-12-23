# Mathematics

A bounded real calculator for Aides 0.8.1 and later. Computation runs offline in an isolated Aides runner. It has no child operations, storage, network or system access.

Use explicit multiplication, parentheses, decimal or scientific literals, constants `pi` (`π`) and `e`, variables `x` and `a`, and `+ - * / ^`. Powers require integers from −16 to 16. The functions are `sin`, `cos`, `tan` (radians), `sqrt`, `abs`, `ln` and `exp`. Multiplication and division group left to right. Power groups right to left and precedes unary minus.

## Numerical limits

- Expressions allow 192 characters, 96 tokens, 16 levels of parser recursion and tree height 12. Constant bounds and evaluation points allow 64 characters each and absolute values up to 1,000,000. The minimum interval width is 10⁻⁷. Parameter a ranges from −10 to 10. Intermediate magnitudes may not exceed 10¹². Trigonometric inputs are limited to ±1,000,000.
- Each call allows 200,000 expression node visits inside the host's independent memory, CPU, elapsed time and cancellation limits. No partial numerical result is returned on budget exhaustion.
- Each function uses 161 samples. Conservative interval checks break uncertain segments and reject integration over them. They can leave gaps even when an expression has a removable singularity. Zooming a chart changes the visible region. Narrow the calculation bounds and run again for finer sampling.
- Real roots and intersections are isolated sampled zeros and continuous sign changes refined by at most 56 bisections, with absolute residual at most 10⁻⁸ and 64 markers per call. An empty result means no root detected at this resolution. Tangencies between samples and tightly grouped crossings can be missed. Coincident sampled runs are flagged separately.
- Definite integrals use adaptive Simpson quadrature with depth up to 36 and an absolute error target of 10⁻⁸. The reported local differences estimate quadrature error. Floating point roundoff, sharp features and aliasing can affect accuracy. No estimate proves an exact bound.

## Test

Use Node.js 24.12 or newer. Set AIDES_COMPONENT_CLI to the absolute path to cli/index.mts in a checkout of Aides-Project/components at the reviewed workflow revision. Run these commands from this repository.

~~~sh
node "$AIDES_COMPONENT_CLI" inspect
node "$AIDES_COMPONENT_CLI" validate
node "$AIDES_COMPONENT_CLI" test
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts.json
node --test 'test/**/*.test.{js,mjs,cjs,ts,mts,cts}'
node "$AIDES_COMPONENT_CLI" package
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
~~~

Set AIDES_COMPONENT_RUNNER to an absolute debug AidesComponentRunner path to rerun the numerical tests inside QuickJS. Use synthetic data only.
