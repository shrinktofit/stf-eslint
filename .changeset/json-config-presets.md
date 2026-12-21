---
"@shrinktofit/eslint-config": patch
---

Add opt-in `/package-json` and `/tsconfig` presets. Their recommended rules
check redundant type targets in package exports and repeated inherited
TypeScript options. The package manifest conventions preset checks private
package versions and validates descriptions when present.
