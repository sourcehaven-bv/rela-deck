---
id: RR-C2XWW1
type: review-response
title: 'Design: test the rendered dot for token colours'
finding: A composable test alone does not show that a section heading paints a --rl-kit or --rl-custom token.
severity: minor
resolution: FlyoutList.test.ts mounts a grouped list and checks the dot style for kit-teal-300 and custom-brand.
status: addressed
---
