---
id: RR-SBHZV3
type: review-response
title: 'Code: as never cast in the FlyoutList fixture'
finding: The list fixture is cast with as never so the type change is not checked there.
severity: nit
reason: Every fixture in FlyoutList.test.ts uses the same cast because the schema store type needs fields the test does not care about; the type is checked by vue-tsc in useListGrouping.ts.
status: wont-fix
---
