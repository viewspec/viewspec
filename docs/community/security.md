# Security Policy

[한국어](../ko/community/security.md)

ViewSpec is currently a documentation language and tooling project. It is not an executable UI runtime.

## Supported versions

Security fixes target the latest released CalVer version.

## Reporting a vulnerability

Please do not disclose suspected vulnerabilities publicly before maintainers have had a chance to review them.

If private security advisories are available for the repository, use them. Otherwise, open a minimal public issue that says a security report exists without including exploit details, and maintainers will provide a private follow-up path.

## Scope

Security reports may include:

- parser or formatter behavior that can cause unsafe file writes,
- CLI behavior that unexpectedly reads or writes outside requested paths,
- package publishing or supply-chain concerns,
- dependency vulnerabilities with a plausible impact on this project.

Out of scope:

- requests to add framework-specific runtime security features,
- vulnerabilities in generated downstream applications unless caused by ViewSpec tooling.
