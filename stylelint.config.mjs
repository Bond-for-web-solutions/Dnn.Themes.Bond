// Source-level CSS rules for the Bond Theme (docs/css-architecture.md).
// The build re-checks what ships (@layer, url() resolution, budgets).
import bond from './build/stylelint/plugin.mjs';

/** @type {import('stylelint').Config} */
export default {
  plugins: bond,
  reportDescriptionlessDisables: true,
  reportNeedlessDisables: true,
  reportInvalidScopeDisables: true,
  overrides: [{ files: ['**/*.scss'], customSyntax: 'postcss-scss' }],
  rules: {
    'bond/selector-scope': true,
    'bond/bem': true,
    'bond/no-bootstrap-restyle': true,
    'bond/custom-layer': true,

    'custom-property-pattern': [
      '^(bond|bs)-[a-z0-9]+(?:-[a-z0-9]+)*$|^[a-z][a-z0-9]{1,11}-[a-z0-9]+(?:-[a-z0-9]+)*$',
      { message: (p) => `Custom property "--${p}" must be namespaced (--bond-*, Bootstrap's --bs-*, or a client prefix)` },
    ],
    'keyframes-name-pattern': ['^[a-z][a-z0-9]{1,11}-[a-z0-9-]+$', { message: (k) => `@keyframes "${k}" must be prefixed (e.g. bond-fade-up)` }],

    // Specificity control: no ids, no !important, shallow selectors.
    'selector-max-id': 0,
    'declaration-no-important': true,
    'selector-max-specificity': ['0,4,2'],
    'selector-max-compound-selectors': 5,

    // Spacing (docs/css-architecture.md#spacing): gap between elements, one padding
    // shorthand inside a box. margin: 0 only resets browser/Bootstrap defaults.
    'property-disallowed-list': [[/^margin-/, /^padding-/], { message: (p) => `"${p}" is not used: space between elements is the parent's gap, space inside a box one padding shorthand - see docs/css-architecture.md#spacing` }],
    'declaration-property-value-allowed-list': [{ margin: ['0'] }, { message: (p, v) => `"margin: ${v}" - space between elements is the parent's gap; margin: 0 only resets defaults - see docs/css-architecture.md#spacing` }],

    // Cascade layers lose to DNN's unlayered default.css and module CSS.
    'at-rule-disallowed-list': [['layer'], { message: '@layer is not used in DNN themes - see docs/css-architecture.md#no-cascade-layers' }],

    // Correctness.
    'declaration-block-no-duplicate-properties': [true, { ignore: ['consecutive-duplicates-with-different-syntaxes'] }],
    'declaration-block-no-duplicate-custom-properties': true,
    'no-duplicate-selectors': true,
    'block-no-empty': true,
    'color-no-invalid-hex': true,
    'font-family-no-missing-generic-family-keyword': true,
    'property-no-unknown': true,
    'selector-pseudo-class-no-unknown': true,
    'selector-pseudo-element-no-unknown': true,
    'unit-no-unknown': true,
    'function-url-no-scheme-relative': true,
    'function-url-scheme-allowed-list': ['data'],
  },
};
