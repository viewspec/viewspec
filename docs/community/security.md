# Security Policy

[한국어](../ko/community/security.md)

ViewSpec is currently a documentation language and tooling project. It is not an executable UI runtime.

## Supported versions

Security fixes target the latest released version.

## Reporting a vulnerability

Do not open a public issue or discussion for a suspected vulnerability. Use the [private report form](https://github.com/viewspec/viewspec/security/advisories/new); only the maintainers can read it.

Include the version, the file or command that shows the problem, and what an attacker could do with it.

## Scope

Security reports may include:

- parser or formatter behavior that can cause unsafe file writes,
- CLI behavior that unexpectedly reads or writes outside requested paths,
- package publishing or supply-chain concerns,
- dependency vulnerabilities with a plausible impact on this project.

Out of scope:

- requests to add framework-specific runtime security features,
- vulnerabilities in generated downstream applications unless caused by ViewSpec tooling.
