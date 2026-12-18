---
title: "It was a Velociraptor"
short: Velociraptor
date: 2026-12-18
kind: write-up
vendor: Rapid7 / Velocidex
product: Velociraptor 0.77.4
cves:
  - CVE-2026-149145
  - CVE-2026-147838
  - CVE-2026-148113
  - CVE-2026-148623
severity: 2 High, 2 Medium
fixed_in: 0.77.5
advisory: https://docs.velociraptor.app/announcements/advisories/
bounty: 0
specimen: raptor
latin: Velociraptor mongoliensis
summary: "Four CVEs in Velociraptor, the open-source DFIR server: a tenant admin who takes over the root org, a case trick that opens other tenants' files, a reader who can kill the server, and a secret that leaks to the people allowed to use it. All fixed in 0.77.5."
---

Velociraptor is the endpoint forensics and incident response server from Velocidex, now part of Rapid7. One server can host many organisations, each with its own users, endpoints and evidence. In a multi-tenant setup, Velociraptor's permission checks are the only thing keeping one tenant's evidence away from the next.

We built 0.77.4 from source in a lab, read every one of its 46 published advisories first, then went looking for the cracks they hadn't found. Eight reports went to Rapid7 on 6 December. Four of them are now CVEs.

<div class="win" role="img" aria-label="Win95 window: kill_list.exe, Velociraptor by Rapid7, 4 of 4 confirmed">
  <div class="bar"><span>kill_list.exe</span><span class="x" aria-hidden="true">&times;</span></div>
  <div class="body">
    <svg class="glyph" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="#fff" stroke="#000" stroke-width="1.5"/><rect x="14" y="13" width="4" height="11" fill="#000080"/><rect x="14" y="7" width="4" height="4" fill="#000080"/></svg>
    <div>Target: Velociraptor by Rapid7<br><b>4 of 4 confirmed.</b><br>CVE-2026-149145 &middot; High 8.7<br>CVE-2026-147838 &middot; High 7.7<br>CVE-2026-148113 &middot; Medium 6.5<br>CVE-2026-148623 &middot; Medium 4.9</div>
  </div>
  <div class="btns"><span>Extinct</span></div>
</div>

## 01. The tenant admin who became the server

> **CVE-2026-149145** &middot; High 8.7 &middot; needs: administrator in any child org

The `query()` plugin has a `runas` argument for impersonation. It checked that the caller was allowed to impersonate, but never checked *who* they were impersonating. Any name worked, including `VelociraptorServer`, the reserved name of the server superuser. And the ACL manager says yes to everything when the principal string matches that name.

So a child-org admin could become the superuser inside their own org, hop into root, and make themselves a root administrator:

```sql
SELECT * FROM query(runas='VelociraptorServer', query={
  SELECT * FROM query(org_id='root', query={
    SELECT user_create(user='new_root_admin', roles=['administrator'], orgs=['root'])
    FROM scope() }) })
```

A root administrator controls every tenant on the server. Server hardening (`prevent_execve`, denied plugins, the file sandbox) didn't help, and the audit log recorded the action as `VelociraptorServer`.

## 02. /Orgs is not /orgs

> **CVE-2026-147838** &middot; High 7.7 &middot; needs: an analyst who can run VQL

The `fs` accessor keeps VQL users out of `/acl`, `/config`, `/orgs`, `/secrets` and `/users` with a deny list. The deny list was checked against the path exactly as typed, and on Linux that check is case-sensitive. When the open failed, the accessor helpfully retried with the correct case and opened the real file.

`/orgs/...` was blocked. `/Orgs/...` sailed through. From there an analyst in root could:

- find a tenant's org ID (only 65,536 possible values, about four seconds of VQL),
- read its audit log, notebooks, collected results and uploaded files,
- read `/Users/<name>.db`: another user's SHA-256 password hash and salt, ready to crack offline.

Windows servers weren't affected, because there the check already ignores case.

## 03. One request, whole server down

> **CVE-2026-148113** &middot; Medium 6.5 &middot; needs: `reader`, the lowest role

`SearchFile` took an unsigned 64-bit offset and cast it to a signed one. Send `18446744073709551615` and it becomes `-1`. On a backwards search the code then ran `make([]byte, offset)` with that negative length, and Go panicked.

```
panic: runtime error: makeslice: len out of range
  api/filesearch.go:101
```

The gRPC server had no panic recovery, so that one panic ended the whole frontend process: the GUI, the API and every endpoint connection, for every org. With an automatic restart, the attacker just sends it again.

## 04. The secret you could use but not see

> **CVE-2026-148623** &middot; Medium 4.9 &middot; needs: permission to use an HTTP secret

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

## Timeline

- **6 Dec 2026** Eight reports sent to Rapid7, built and tested on 0.77.4.
- **9 Dec** The runas impersonation bug, first declined, is reopened and gets a CVE. The secrets leak is confirmed.
- **11 Dec** The case-folding bypass is validated and gets a CVE.
- **16 Dec** Velociraptor 0.77.5 ships with all four fixes, and the advisories go up.
- **18 Dec** This write-up.

## Fix

Update to **0.77.5** or later. If you run Velociraptor multi-tenant, do it today.

Thanks to the Rapid7 PSIRT and the Velocidex team for reopening a report they had closed, and for shipping the fixes fast.
