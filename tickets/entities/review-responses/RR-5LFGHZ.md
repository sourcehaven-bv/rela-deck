---
id: RR-5LFGHZ
type: review-response
title: No fallback without an exclusive rename
finding: renamex_np and renameat2 fail on SMB, NFS, exFAT and similar, leaving the user stuck.
severity: significant
resolution: On EINVAL, ENOTSUP, EOPNOTSUPP or ENOSYS, renameNoReplace checks and then renames. Both paths tested.
status: addressed
---
