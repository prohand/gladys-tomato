# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-22

- Maintenance release, no functional change.

## [1.1.0] - 2026-12-10

### Added

- First version of the Tomato integration, created from the Gladys JavaScript template.
- Presence detection from a router running Tomato, FreshTomato or AdvancedTomato, read on the local network (`update.cgi`, HTTP Basic login and `http_id`, optional HTTPS with or without certificate check).
- One device per network client (keyed by its MAC address, named after its DHCP host name) with a presence sensor, published every minute while the device is connected.
- Away delay before a device counts as gone, configurable scan interval, optional tracking of the wired devices (ARP table).
- "Test the connection" button in the Configuration screen, and a connection status explaining what to fix.
- Scene triggers: device connected, device left, unknown device connected, router online or unreachable.
- Scene actions: read the router now, check a device.
- "Home network" dashboard widget: connected devices, who is home, router status, refresh button.
- Documentation in English, French, German and Spanish, and a cover image.

### Changed

- Checked the SDK `@gladysassistant/integration-sdk` against npm: `0.16.1` is already the latest release.

### Removed

- The template examples: demo devices, Open-Meteo weather station, their actions, scene entries, widget and tests.

[Unreleased]: https://github.com/prohand/gladys-tomato/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/prohand/gladys-tomato/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/prohand/gladys-tomato/releases/tag/v1.1.0
