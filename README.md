# Tomato

Presence detection in Gladys from the devices connected to a router running the Tomato firmware (Tomato, FreshTomato, AdvancedTomato), read on the local network.

_Détection de présence par les appareils connectés à un routeur Tomato._

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

Features: one presence sensor per followed device (phone, laptop...), scene triggers (device connected or gone, unknown device, router unreachable), scene actions (read the router, check a device) and a "Home network" dashboard widget.

## Install

From Gladys: **Integrations** → external integrations store → **Tomato** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/prohand/gladys-tomato · Open in a codespace: https://codespaces.new/prohand/gladys-tomato

The Docker image is published by the **Release** workflow as `ghcr.io/prohand/gladys-tomato:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
