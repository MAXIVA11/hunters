---
title: "Velociraptor V2"
short: Velociraptor V2
date: 2026-12-27
kind: write-up
vendor: Rapid7 / Velocidex
product: Velociraptor 0.77.5
cves:
  - CVE-2026-156984
  - CVE-2026-156986
  - CVE-2026-156988
  - CVE-2026-156985
  - CVE-2026-156987
  - CVE-2026-156989
severity: 1 Critical, 5 Medium
fixed_in: 0.77.6
advisory: https://docs.velociraptor.app/announcements/advisories/v0.77/
bounty: 0
specimen: raptor-skull
latin: Velociraptor mongoliensis
summary: "Six more CVEs in Velociraptor, the open-source DFIR server. The worst one lets somebody without an account run JavaScript in a root administrator's session. All six are fixed in 0.77.6."
---

In [the first write-up](/hunters/writeups/velociraptor/) we covered four Velociraptor CVEs that were fixed in 0.77.5. When that release came out, we tested the official build in our lab, starting with the fixes. Two of them could be bypassed, and the same round turned up four new bugs.

One server can host many organisations, each with its own users and evidence. Below, "root" is the main org that manages the server, and a "child org" is one tenant.

<div class="win" role="img" aria-label="Window: Velociraptor 0.77.5, six CVEs, one Critical and five Medium, fixed in 0.77.6">
  <div class="bar"><span>Velociraptor 0.77.5</span><span class="x" aria-hidden="true">&times;</span></div>
  <div class="body">
    <svg class="glyph" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3 L30 28 L2 28 Z" fill="#ffff00" stroke="#000" stroke-width="1.5"/><rect x="14.5" y="11" width="3" height="9" fill="#000"/><rect x="14.5" y="22" width="3" height="3" fill="#000"/></svg>
    <div><b>6 CVEs</b><br>CVE-2026-156984 &middot; Critical 9.6<br>CVE-2026-156986 &middot; Medium 6.8<br>CVE-2026-156988 &middot; Medium 6.5<br>CVE-2026-156985 &middot; Medium 5.5<br>CVE-2026-156987 &middot; Medium 4.9<br>CVE-2026-156989 &middot; Medium 4.3</div>
  </div>
  <div class="btns"><span>Update to 0.77.6</span></div>
</div>

## 01. A failed login that takes over the administrator

> **CVE-2026-156984** &middot; Critical 9.6 &middot; needs: network access to the GUI, no account

Velociraptor has a debug server under `/debug/`, open only to root administrators. One of its pages shows the server's recent log lines. The page wrote those lines into the browser without escaping them, so HTML inside a log line became part of the page.

A failed login is also a log line, and it contains the username exactly as it was typed. An attacker without an account could send one login attempt with HTML as the username:

```
curl -k -u '<img src=x onerror=...>:x' \
  https://velociraptor.example:8889/api/v1/GetUserUITraits
HTTP 401
```

The login fails and the script waits in the log. It runs when a root administrator opens the log page, with that administrator's rights. In our lab it created a new root administrator, and the attacker then logged in with that account. From there they control every tenant and can run commands on the enrolled endpoints.

The administrator has to open the page while the line is among the last 1,000 or so in the log, but the attacker can send it again at any time. We tested this with the default Basic login on Windows and Linux.

If you can't update yet, Rapid7's workaround is to download the profiles with the `everything.zip` link and read them offline.

## 02. The deny list and the letter ſ

> **CVE-2026-156986** &middot; Medium 6.8 &middot; needs: a root org user who can run VQL

This one bypasses the fix for CVE-2026-147838. In 0.77.4, `/orgs` was blocked and `/Orgs` was not. Version 0.77.5 converted the path to lower case before checking it against the deny list.

The code that opens the file compares names with Unicode rules, and there the old long s, `ſ` (U+017F), counts as an `s`. Lower-casing leaves `ſ` unchanged. The deny list saw an unknown folder, and the file store opened the real one:

```sql
SELECT read_file(accessor='fs', filename='/orgs/OH5KG/notebooks/...')
FROM scope()
-- blocked

SELECT read_file(accessor='fs', filename='/orgſ/OH5KG/notebooks/...')
FROM scope()
-- {"name":"TenantB IR","description":"TenantB CONFIDENTIAL ...
```

An analyst in the root org could read other tenants' notebooks, collected files, hunt results and audit logs.

## 03. Impersonating an administrator, again

> **CVE-2026-156988** &middot; Medium 6.5 &middot; needs: administrator in a child org

This one gets around the fix for CVE-2026-149145. In 0.77.4 a child org administrator could run queries as the server's superuser with `query(runas=...)`. Version 0.77.5 blocked that one name. Other users were still allowed, including root administrators who are members of the child org. That's common, because a root administrator who creates an org with the built-in artifact is added to it.

```sql
SELECT * FROM query(runas='root_admin', query={
  SELECT user_grant(user='tenant_admin',
                    roles=['administrator'], orgs=['root'])
  FROM scope() })
```

`user_grant()` checked the rights of the impersonated user, who is allowed to do this. The tenant administrator became a root administrator.

## 04. Sharing a secret that isn't yours

> **CVE-2026-156985** &middot; Medium 5.5 &middot; needs: administrator in a child org that was given a secret

The root org can share a secret, such as an API key, with chosen tenants. When a child org loaded a shared secret, it received the root org's own object from memory instead of a copy. The child org administrator could then edit who it was shared with:

```sql
SELECT secret_modify(name='s9', type='HTTP Secrets',
                     add_orgs=['OH5KG'], add_users=['other_tenant_admin'])
FROM scope()
```

The other tenant could now use the root org's key. The record on disk didn't change, so the stored sharing list still showed only the original tenant.

## 05. The error message that contains the key

> **CVE-2026-156987** &middot; Medium 4.9 &middot; needs: permission to use an HTTP secret

Users can be allowed to use a secret without seeing it. When a request made with an HTTP secret failed, `http_client()` returned the error text from Go, and that text includes the full URL. The user could force a failure with a very short timeout:

```sql
SELECT Content FROM http_client(url='secret://root_hook2', timeout=0.000001)
-- Get "https://hooks.example.invalid/services/.../ROOTTOKEN-2b77
--   ?apikey=ROOT-APIKEY-2b77": context deadline exceeded
```

Many webhook services keep the credential in the URL itself. With it, the user can call the service directly, without Velociraptor. Headers were not exposed this way.

## 06. A read-only user who rewrites evidence

> **CVE-2026-156989** &middot; Medium 4.3 &middot; needs: the `reader` role with API access

`timeline_add()` writes a timeline into a notebook, but it only checked for permission to read results. A read-only account could replace a timeline in somebody else's private notebook. In our test, an entry that recorded an attacker's logon was replaced with "nothing suspicious here".

The same account was refused when it tried to edit the notebook or delete the timeline through the other functions.

## Timeline

- **17 Dec 2026** Velociraptor 0.77.5 is released.
- **18 Dec** Eight reports sent to Rapid7. Two of them did not become CVEs.
- **21 Dec** Rapid7 accepts six and reserves the CVEs.
- **22 Dec** Velociraptor 0.77.6 is released with the fixes.
- **25 Dec** The advisories are published.
- **27 Dec** This write-up.

## Fix

Update to **0.77.6** or later. If you updated to 0.77.5 after our first write-up, you still need this one.

Thanks to Mike Cohen, the Velocidex team and the Rapid7 PSIRT for fixing all six within days.
