---
"@shrinktofit/eslint-config": patch
---

Enable `@shrinktofit/prefer-source-extensions` in source conventions with configurable
resource extensions and exceptions for compiled imports. The package manifest recommended
preset orders keys and prefers implicit root exports. The tsconfig recommended preset
orders keys and matches only standard tsconfig filenames. Projects using other preset
names can add their own file patterns. Private package versions still default to `0.0.0`.
