---
title: "Is Enterprise that hard?"
short: Enterprise
date: 2025-06-20
kind: write-up
platform: TryHackMe (Hard)
specimen: burying
latin: Burying beetle
summary: "An Active Directory room cracked by enumeration: Kerberos user harvesting, open SMB shares, credentials left in an old Git commit, Kerberoasting, then an unquoted service path to SYSTEM."
original: https://github.com/MAXIVA11/TryHackMe-Enterprise
---


![Enterprise](https://github.com/user-attachments/assets/b78b60e7-f46e-42d4-a140-0dd34c588cb1)

> **90% of today’s attacks boil down to solid enumeration.**  
> When it comes to Active Directory exploitation, the real question is:  
> *How much can I achieve without authentication?*

---

## Enumeration

Like any good CTF, we begin with a port scan to identify open ports and detect services/versions.

![Port Scan](https://github.com/user-attachments/assets/eae14d05-30c3-4f89-a594-bb6759d5edea)

---

### Port 80 - HTTP

Nothing exciting here except a `robots.txt` file dropping some subtle hints.

![robots.txt](https://github.com/user-attachments/assets/2ceb01df-d85d-4176-90e0-7dd2222d14f1)  
![robots.txt content](https://github.com/user-attachments/assets/30d86715-70c4-459b-83bb-914ec512ca88)

---

### Port 88 - Kerberos

Kerberos is running here. Even without credentials, we can perform **unauthenticated enumeration** to harvest valid usernames. Using `kerbrute`, we gathered **9 unique usernames** in about 5 minutes. I left it running in the background as a fallback.

![Kerberos Enumeration](https://github.com/user-attachments/assets/35e8db53-421e-404b-8a61-225816f1c9e7)

---

### Port 445 - SMB (Where the Fun Begins)

SMB is a goldmine for enumeration. I started with `enum4linux-ng` (a modern upgrade to `enum4linux`) to poke around. Both SMB and RPC allow unauthenticated access—nice!

![enum4linux-ng output](https://github.com/user-attachments/assets/0874a263-b09c-447f-a222-13522e8c630a)

Next, I used `crackmapexec` to list SMB shares and their permissions:

- **Docs** — Contained 2 encrypted credential files  
- **IPC$** — Nothing useful  
- **Users** — Extracted usernames, saved to `users.txt` (combined with Kerbrute findings)

![SMB Shares](https://github.com/user-attachments/assets/8a09a7d4-0ee9-4a3b-973c-da80088801df)  
![Users Share Content](https://github.com/user-attachments/assets/56e8436d-fbc8-4bec-816c-fed3998d9c95)

---

### RID Brute Forcing

Time to escalate enumeration with **Relative Identifier (RID) brute forcing** against the Domain Controller.

**What is RID Brute Forcing?**  
- The domain SID (Security Identifier) is known.  
- We iterate through possible RIDs (e.g., 500, 501, 502, …, 1500).  
- Query the DC: “Who has SID = domain-SID + RID?”  
- If the DC responds, we’ve got a valid user!

This technique is a powerful way to enumerate usernames directly from the DC.

![RID Brute Forcing](https://github.com/user-attachments/assets/ba6f491a-a85a-4a4a-b7f1-2cde94704119)

---

### Ports 5357, 5985, and 7990 - HTTP Services

Revisiting the Nmap scan revealed **three additional HTTP services**:

![Nmap Scan](https://github.com/user-attachments/assets/831fa4a4-0448-4db9-b40e-579a148cda64)

- **Port 5357** — Nothing useful.  
- **Port 5985** — Dead end.  
- **Port 7990** — Jackpot! Atlassian Bitbucket (Git Server).  

---

### Port 7990 - Atlassian Login Page

Visiting `http://<IP>:7990` displays an **Atlassian login page** with a custom message.

![Bitbucket Login](https://github.com/user-attachments/assets/8fcc9c4b-a868-471f-916b-176ce30fbf3a)

The message hints at something external. Googling `"Enterprise-THM GitHub"` leads to a GitHub repo: **Enterprise.THM**.

---

## Credential Access

In the **People** tab of the GitHub organization, we find a user: **Nik-enterprise-dev**. His repo, `mgmtScript.ps1`, looks generic at first, but the **initial commit history** reveals **plaintext credentials**!

![Commit Credentials](https://github.com/user-attachments/assets/2469e408-02d1-4f39-be80-912ccc350c00)

---

## Validating Credentials with Kerberos

Using the credentials for **nik**, we validate them against SMB with `crackmapexec`, confirming **nik** as a valid domain user.

![Valid SMB Login](https://github.com/user-attachments/assets/2d2942d6-01f5-44d1-a484-c83ea98beed2)

---

### Enumeration with Credentials

With valid credentials, I tested remote execution methods, but all have failed:

- **smbexec** — Failed  
- **wmiexec** — Failed  
- **psexec** — Failed  
- **RDP** — Failed  

Back to Kerberos for more enumeration!

---

### Kerberos Attacks

With credentials, we can now perform two key Kerberos attacks:

- **ASREPRoasting**  
  - Unauthenticated attack targeting users with `UF_DONT_REQUIRE_PREAUTH`.  
  - Result: No such users found.  

- **Kerberoasting**  
  - Requires authentication (we have nik’s creds!).  
  - Extracts TGS tickets for users with SPNs.  
  - Using `GetUserSPNs.py`, we retrieved several targets.

![Kerberoasting Results](https://github.com/user-attachments/assets/98fdd7e9-3005-44e8-891d-8c3737c6b6ab)

---

### Cracking Kerberoast Hashes

We saved the TGS hashes to `hash.txt` and cracked them with **John the Ripper**, revealing one valid password.

![John the Ripper Cracked Hash](https://github.com/user-attachments/assets/8f3d06b0-19e1-4964-bfc3-a785c4e470c5)

---

## Initial Access - TA0001

With credentials for **bitbucket**, we tested for access. RDP worked this time!

![RDP Success](https://github.com/user-attachments/assets/7ace2e5a-46df-40a4-8608-c106042f19d1)

**Pro Tip**: Use `xfreerdp` with:  
- `/drive` — Mount a local folder for file transfers  
- `/clipboard` — Enable clipboard sharing  

First flag captured:

![First Flag](https://github.com/user-attachments/assets/1f4e289c-3011-47ce-81bd-fe442461da2c)

---

## Privilege Escalation

Running `WinPEAS.ps1` uncovered an **unquoted service path** vulnerability.

![WinPEAS Output](https://github.com/user-attachments/assets/e8739811-8396-496d-9b1a-2bd3845465fa)

**What is an Unquoted Service Path?**  
If a service’s executable path has spaces and isn’t quoted, Windows may misinterpret it. Here:  
`C:\Program Files (x86)\Zero Tier\Zero Tier One\ZeroTier One.exe`  
Windows might try:  
- `C:\Program.exe`  
- `C:\Program Files (x86)\Zero.exe`

---

### Exploitation

1. Upload a malicious `Zero.exe` to `C:\Program Files (x86)\Zero Tier`.  
2. Start the vulnerable service.  
3. The service executes our shell, granting a **SYSTEM** reverse shell.

![SYSTEM Shell](https://github.com/user-attachments/assets/10ac974f-e396-4570-b5b5-d7c906fe4481)

Finally, we grab `root.txt`:

![Root Flag](https://github.com/user-attachments/assets/ade3dbe7-dd9f-47a9-ada1-35596bdaa155)

---
