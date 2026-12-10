// -----------------------------------------------------------------------------
// Texts shown to the user by the code (connection status, action results,
// widget). Multi-language objects: Gladys picks the user's language, with
// English as the fallback.
// -----------------------------------------------------------------------------

// Router link errors, by TomatoError code (src/tomato.js).
export const ERROR_MESSAGES = {
  not_configured: {
    en: 'Fill in the router address, login and http_id in the configuration.',
    fr: "Renseignez l'adresse du routeur, l'identifiant et le http_id dans la configuration.",
    de: 'Geben Sie Routeradresse, Anmeldung und http_id in der Konfiguration ein.',
    es: 'Indique la dirección del router, el usuario y el http_id en la configuración.',
  },
  auth: {
    en: 'The router refused the login: check the username and password.',
    fr: "Le routeur refuse la connexion : vérifiez l'identifiant et le mot de passe.",
    de: 'Der Router lehnt die Anmeldung ab: Benutzername und Passwort prüfen.',
    es: 'El router rechaza el acceso: compruebe el usuario y la contraseña.',
  },
  unreachable: {
    en: 'The router cannot be reached: check its address, port and HTTPS setting.',
    fr: "Le routeur est injoignable : vérifiez son adresse, son port et l'option HTTPS.",
    de: 'Router nicht erreichbar: Adresse, Port und HTTPS-Einstellung prüfen.',
    es: 'No se puede contactar con el router: compruebe dirección, puerto y HTTPS.',
  },
  timeout: {
    en: 'The router did not answer in time.',
    fr: "Le routeur n'a pas répondu à temps.",
    de: 'Der Router hat nicht rechtzeitig geantwortet.',
    es: 'El router no respondió a tiempo.',
  },
  http: {
    en: 'The router answered with an error: check the address and port.',
    fr: "Le routeur a répondu par une erreur : vérifiez l'adresse et le port.",
    de: 'Der Router meldet einen Fehler: Adresse und Port prüfen.',
    es: 'El router respondió con un error: compruebe la dirección y el puerto.',
  },
  invalid_response: {
    en: 'The router sent no device list: check the http_id.',
    fr: "Le routeur n'a renvoyé aucune liste d'appareils : vérifiez le http_id.",
    de: 'Der Router hat keine Geräteliste gesendet: http_id prüfen.',
    es: 'El router no envió la lista de dispositivos: compruebe el http_id.',
  },
};

const UNKNOWN_ERROR = {
  en: 'Reading the router failed, check the integration logs.',
  fr: "La lecture du routeur a échoué, consultez les logs de l'intégration.",
  de: 'Lesen des Routers fehlgeschlagen, siehe Integrationsprotokolle.',
  es: 'La lectura del router falló, consulte los registros de la integración.',
};

/** Localized message of an error of the router link. */
export function errorMessage(err) {
  return ERROR_MESSAGES[err?.code] ?? UNKNOWN_ERROR;
}

/** "N devices connected to the router". */
export function connectedMessage(count) {
  if (count === 1) {
    return {
      en: '1 device connected to the router.',
      fr: '1 appareil connecté au routeur.',
      de: '1 Gerät mit dem Router verbunden.',
      es: '1 dispositivo conectado al router.',
    };
  }
  return {
    en: `${count} devices connected to the router.`,
    fr: `${count} appareils connectés au routeur.`,
    de: `${count} Geräte mit dem Router verbunden.`,
    es: `${count} dispositivos conectados al router.`,
  };
}

/**
 * Throwable error carrying the English text, for the handlers whose failure
 * message the core shows as is (scene actions, widget actions).
 */
export function userError(err) {
  const message = errorMessage(err).en;
  return new Error(message, { cause: err });
}
