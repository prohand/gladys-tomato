# Security policy

## Supported versions

Only the latest release of the Tomato integration receives security fixes. Update
the integration from Gladys before reporting a problem.

## Reporting a vulnerability

Please do **not** report a security problem in a public issue, pull request or
forum post.

Report it privately through GitHub: open the [Security tab](https://github.com/prohand/gladys-tomato/security)
of this repository, then **Report a vulnerability**.

Include, when you can:

- the version of the integration and of Gladys;
- what an attacker can do, and the steps to reproduce it;
- the log lines that help (remove tokens, passwords, the router `http_id` and
  addresses first).

The fix ships as a new version of the integration, and the advisory is published
once users can update.

## Scope

In scope: the code of this repository and the Docker image it publishes.

The integration stores the login, password and `http_id` of your router in the
Gladys configuration, and only sends them to the router address you configured,
on your local network. It never logs them.

Out of scope: Gladys Assistant itself (report to
[GladysAssistant/Gladys](https://github.com/GladysAssistant/Gladys/security)) and
the Tomato firmware of your router (report to its maintainers, e.g.
[FreshTomato](https://freshtomato.org/)).
