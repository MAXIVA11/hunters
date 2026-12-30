---
title: "Four CVEs in Velociraptor"
date: 2026-12-18
vendor: Rapid7 / Velocidex
product: Velociraptor 0.77.4
bugs:
  - { cve: CVE-2026-149145, score: 8.7, level: High, what: "A tenant administrator takes over the root org" }
  - { cve: CVE-2026-147838, score: 7.7, level: High, what: "A change of letter case opens other tenants’ files" }
  - { cve: CVE-2026-148113, score: 6.5, level: Medium, what: "A read-only user can stop the server" }
  - { cve: CVE-2026-148623, score: 4.9, level: Medium, what: "A stored secret leaks to people allowed to use it" }
fixed_in: 0.77.5
advisory: https://docs.velociraptor.app/announcements/advisories/
specimen: raptor
summary: "The first round in Velociraptor, an open-source server for investigating security incidents. The worst bug lets the administrator of one tenant take over the whole server. All four are fixed in 0.77.5."
---

Velociraptor is the endpoint forensics and incident response server from Velocidex, now part of Rapid7. One server can host many organisations, each with its own users, endpoints and evidence. In a multi-tenant setup, Velociraptor's permission checks are the only thing keeping one tenant's evidence away from the next.

We built 0.77.4 from source in a lab, read every one of its 46 published advisories first, then went looking for the cracks they hadn't found. Eight reports went to Rapid7 on 6 December. Four of them are now CVEs.

## The tenant admin who became the server {#cve-2026-149145}

> CVE-2026-149145, High 8.7. Needs an administrator account in any child org.

The `query()` plugin has a `runas` argument for impersonation. It checked that the caller was allowed to impersonate, but never checked *who* they were impersonating. Any name worked, including `VelociraptorServer`, the reserved name of the server superuser. And the ACL manager says yes to everything when the principal string matches that name.

So a child-org admin could become the superuser inside their own org, hop into root, and make themselves a root administrator:

```sql
SELECT * FROM query(runas='VelociraptorServer', query={
  SELECT * FROM query(org_id='root', query={
    SELECT user_create(user='new_root_admin', roles=['administrator'], orgs=['root'])
    FROM scope() }) })
```

A root administrator controls every tenant on the server. Server hardening (`prevent_execve`, denied plugins, the file sandbox) didn't help, and the audit log recorded the action as `VelociraptorServer`.

## /Orgs is not /orgs {#cve-2026-147838}

> CVE-2026-147838, High 7.7. Needs an analyst who can run VQL.

The `fs` accessor keeps VQL users out of `/acl`, `/config`, `/orgs`, `/secrets` and `/users` with a deny list. The deny list was checked against the path exactly as typed, and on Linux that check is case-sensitive. When the open failed, the accessor helpfully retried with the correct case and opened the real file.

`/orgs/...` was blocked. `/Orgs/...` sailed through. From there an analyst in root could:

- find a tenant's org ID (only 65,536 possible values, about four seconds of VQL),
- read its audit log, notebooks, collected results and uploaded files,
- read `/Users/<name>.db`: another user's SHA-256 password hash and salt, ready to crack offline.

Windows servers weren't affected, because there the check already ignores case.

## One request, whole server down {#cve-2026-148113}

> CVE-2026-148113, Medium 6.5. Needs the `reader` role, the lowest one.

`SearchFile` took an unsigned 64-bit offset and cast it to a signed one. Send `18446744073709551615` and it becomes `-1`. On a backwards search the code then ran `make([]byte, offset)` with that negative length, and Go panicked.

```
panic: runtime error: makeslice: len out of range
  api/filesearch.go:101
```

The gRPC server had no panic recovery, so that one panic ended the whole frontend process: the GUI, the API and every endpoint connection, for every org. With an automatic restart, the attacker just sends it again.

## The secret you could use but not see {#cve-2026-148623}

> CVE-2026-148623, Medium 4.9. Needs permission to use an HTTP secret.

Velociraptor's secrets let someone use a credential without seeing it. `http_client(url='secret://...')` made a shallow copy of its arguments, then merged the secret's headers, params and cookies into the dicts the caller had passed in. Same pointers, so the secret landed in the caller's own variables:

```sql
LET Hdr <= dict()
LET _ <= SELECT * FROM http_client(url='secret://SIEM', headers=Hdr)
SELECT Hdr FROM scope()
-- {"Authorization": "Bearer ROOT-SIEM-TOKEN-..."}
```

The request didn't even have to succeed. A tenant admin who was only allowed to *use* a root org's SIEM webhook walked away with its token and could use it outside Velociraptor, where its audit log never sees it.

## The other four

Four reports were closed as by design. Rapid7's reasons included that clients aren't trusted, that users are trusted collaborators, that an export password isn't treated as a secret, and that basic auth isn't meant for untrusted tenant admins. Fair enough, and it's why we now read a product's threat model before writing a single report.

## Timeline {#timeline}

- **6 Dec 2026** Eight reports sent to Rapid7, built and tested on 0.77.4.
- **9 Dec** The runas impersonation bug, first declined, is reopened and gets a CVE. The secrets leak is confirmed.
- **11 Dec** The case-folding bypass is validated and gets a CVE.
- **16 Dec** Velociraptor 0.77.5 ships with all four fixes, and the advisories go up.
- **18 Dec** This write-up.

## Fix {#fix}

Update to **0.77.5** or later. If you run Velociraptor multi-tenant, do it today.

Thanks to the Rapid7 PSIRT and the Velocidex team for reopening a report they had closed, and for shipping the fixes fast.
