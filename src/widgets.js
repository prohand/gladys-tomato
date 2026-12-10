// -----------------------------------------------------------------------------
// Dashboard widgets (SDK v0.14+, Gladys 5.1+).
//
// The manifest `widgets` field declares the identity of each widget; at
// runtime the integration returns a DECLARATIVE content the core renders
// with its own theme. Each entry of WIDGETS is keyed by the widget `key`:
//   - get(gladys, { settings, language, units, service }): the content,
//     registered with `gladys.onWidgetGet(key, ...)`;
//   - action(gladys, { actionKey, params, settings, service }): a tapped
//     `button`, registered with `gladys.onWidgetAction(key, ...)`.
//
// The content is computed from the last router scan, without a request: the
// scan loop nudges the widget whenever something changed (src/service.js).
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { NETWORK_WIDGET, ROUTER_STATUS } from './service.js';
import { connectedMessage, userError } from './i18n.js';

const logger = createLogger({ name: 'widgets' });

export { NETWORK_WIDGET };

// Keys of the `button` actions the content declares.
export const NETWORK_WIDGET_ACTIONS = { REFRESH: 'refresh' };

// The status list holds 10 rows: the router, then 9 devices.
const MAX_DEVICE_ROWS = 9;

const TEXT = {
  connected: { en: 'Connected', fr: 'Connectés', de: 'Verbunden', es: 'Conectados' },
  atHome: { en: 'At home', fr: 'À la maison', de: 'Zuhause', es: 'En casa' },
  router: { en: 'Router', fr: 'Routeur', de: 'Router', es: 'Router' },
  refresh: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },
  noDevice: {
    en: 'Add your phones from the Discovery tab to follow them here.',
    fr: "Ajoutez vos téléphones depuis l'onglet Découverte pour les suivre ici.",
    de: 'Fügen Sie Ihre Handys im Tab „Erkennung“ hinzu, um sie hier zu sehen.',
    es: 'Añada sus teléfonos desde la pestaña Descubrimiento para seguirlos aquí.',
  },
};

const ROUTER_ROW = {
  [ROUTER_STATUS.ONLINE]: {
    value: { en: 'Online', fr: 'En ligne', de: 'Online', es: 'En línea' },
    color: WIDGET_COLORS.SUCCESS,
  },
  [ROUTER_STATUS.OFFLINE]: {
    value: { en: 'Unreachable', fr: 'Injoignable', de: 'Nicht erreichbar', es: 'Inaccesible' },
    color: WIDGET_COLORS.DANGER,
  },
  unknown: {
    value: { en: 'Waiting', fr: 'En attente', de: 'Warten', es: 'En espera' },
    color: WIDGET_COLORS.NEUTRAL,
  },
  notConfigured: {
    value: {
      en: 'Not configured',
      fr: 'Non configuré',
      de: 'Nicht konfiguriert',
      es: 'Sin configurar',
    },
    color: WIDGET_COLORS.WARNING,
  },
};

const PRESENT = {
  value: { en: 'Connected', fr: 'Connecté', de: 'Verbunden', es: 'Conectado' },
  color: WIDGET_COLORS.SUCCESS,
  icon: 'smartphone',
};
const AWAY = {
  value: { en: 'Away', fr: 'Absent', de: 'Abwesend', es: 'Ausente' },
  color: WIDGET_COLORS.NEUTRAL,
  icon: 'smartphone',
};

function routerRow(status) {
  if (!status.configured) return ROUTER_ROW.notConfigured;
  return ROUTER_ROW[status.routerStatus] ?? ROUTER_ROW.unknown;
}

/** Content of the `network_overview` widget, from the service status. */
export function buildNetworkContent(status) {
  // Present devices first, then by name: what the household looks at.
  const devices = [...status.devices].sort(
    (a, b) => Number(b.present) - Number(a.present) || a.name.localeCompare(b.name),
  );
  const present = devices.filter((device) => device.present).length;
  const components = [
    {
      type: 'value',
      label: TEXT.connected,
      icon: 'wifi',
      value: status.lastScan === null ? '-' : status.connectedCount,
      color: WIDGET_COLORS.PRIMARY,
    },
    {
      type: 'value',
      label: TEXT.atHome,
      icon: 'home',
      value: devices.length === 0 ? '-' : `${present}/${devices.length}`,
      color: present > 0 ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL,
    },
    {
      type: 'status',
      items: [
        { label: TEXT.router, icon: 'server', ...routerRow(status) },
        ...devices
          .slice(0, MAX_DEVICE_ROWS)
          .map((device) => ({ label: device.name, ...(device.present ? PRESENT : AWAY) })),
      ],
    },
  ];
  if (devices.length === 0) {
    components.push({ type: 'text', variant: 'body', text: TEXT.noDevice });
  }
  components.push({
    type: 'button',
    label: TEXT.refresh,
    icon: 'refresh-cw',
    style: 'secondary',
    action: { key: NETWORK_WIDGET_ACTIONS.REFRESH },
  });
  return {
    // The scan loop nudges the widget on every change: the TTL is a safety net.
    ttl_seconds: 300,
    components,
  };
}

export const WIDGETS = {
  [NETWORK_WIDGET]: {
    async get(_gladys, { service }) {
      logger.debug(`onWidgetGet <- ${NETWORK_WIDGET}`);
      return buildNetworkContent(service.status());
    },

    // The toast is the answer; the core then re-pulls the content.
    async action(_gladys, { actionKey, service }) {
      logger.info(`onWidgetAction <- ${NETWORK_WIDGET}.${actionKey}`);
      if (actionKey !== NETWORK_WIDGET_ACTIONS.REFRESH) {
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      try {
        const { clients } = await service.refresh();
        return connectedMessage(clients.size);
      } catch (err) {
        throw userError(err);
      }
    },
  },
};
