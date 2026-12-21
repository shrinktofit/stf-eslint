---
"@shrinktofit/eslint-config": patch
---

This release requires Node.js `^22.22.2 || >=24.15.0` for `eslint-plugin-package-json`.

Add opt-in `/package-json` and `/tsconfig` presets. Their recommended rules
check redundant type targets in package exports and repeated inherited
TypeScript options. The package manifest conventions preset checks private
package versions and validates descriptions when present.
