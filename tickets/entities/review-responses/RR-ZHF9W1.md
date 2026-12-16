---
id: RR-ZHF9W1
type: review-response
title: Project opened from a subfolder not detected
finding: A check on the chosen folder misses data-entry.yaml at the project root found by walking up.
severity: significant
resolution: oldConfigRoot walks up to the first project or .rela folder, as rela does. Tested.
status: addressed
---
