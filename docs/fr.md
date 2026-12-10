# Tomato

Détection de présence par les appareils connectés à un routeur sous firmware **Tomato** (Tomato, FreshTomato, AdvancedTomato, Tomato by Shibby). Gladys lit la liste des appareils du routeur sur votre réseau local : quand votre téléphone rejoint le Wi-Fi, vous êtes à la maison ; quand il a disparu depuis quelques minutes, vous êtes parti. Pas de cloud, pas de compte.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Tomato** et cliquez sur **Installer**.
3. Attendez que le conteneur démarre : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** de l'intégration :

| Champ                               | À renseigner                                                                                                               |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Adresse du routeur                  | Adresse IP ou nom du routeur, par exemple `192.168.1.1`.                                                                   |
| Port                                | Laissez vide : 80, ou 443 en HTTPS.                                                                                        |
| Utiliser HTTPS                      | Activé si vous ouvrez l'interface du routeur en `https://`.                                                                |
| Vérifier le certificat HTTPS        | Désactivez pour le certificat auto-signé de la plupart des routeurs.                                                       |
| Identifiant / Mot de passe          | L'identifiant de l'interface web du routeur.                                                                               |
| http_id                             | Le jeton anti-CSRF de l'interface du routeur (voir ci-dessous).                                                            |
| Intervalle de lecture               | Fréquence de lecture du routeur, en secondes (30 par défaut).                                                              |
| Délai d'absence                     | Secondes sans voir un appareil avant de le considérer parti (180 par défaut : les téléphones en veille quittent le Wi-Fi). |
| Suivre aussi les appareils filaires | Désactivé : seuls les clients Wi-Fi comptent. Activé : les hôtes de la table ARP du routeur comptent aussi.                |

**Trouver le http_id** : connectez-vous à l'interface web du routeur, affichez le code source de la page (clic droit → _Afficher le code source_, ou `Ctrl+U`) et cherchez `http_id`. Copiez la valeur qui suit, qui commence par `TID` (par exemple `TID1a2b3c4d5e6f7a8b`).

Enregistrez, puis cliquez sur **Tester la connexion** : l'intégration indique combien d'appareils sont connectés au routeur. Un problème (mot de passe erroné, mauvais http_id, routeur injoignable) est expliqué sous le bouton et dans l'état de connexion.

## Utilisation

1. Ouvrez l'onglet **Découverte** : chaque appareil connecté au routeur est listé, sous son nom DHCP (ou son adresse MAC).
2. Ajoutez les appareils à suivre, en général le téléphone de chaque membre du foyer.
3. Chaque appareil a un capteur de **présence**. Tant que l'appareil est connecté, Gladys reçoit chaque minute une valeur « vu » ; quand il est parti, les valeurs s'arrêtent. Utilisez-le avec l'action de scène Gladys **Vérifier la présence d'un utilisateur** pour marquer un utilisateur absent après quelques minutes sans son téléphone.

Les appareils sont identifiés par leur adresse MAC. Les téléphones qui utilisent une adresse Wi-Fi « privée » (aléatoire) peuvent en changer : désactivez cette option pour le réseau de la maison sur le téléphone.

## Scènes et tableaux de bord

**Déclencheurs de scène**

- **Appareil connecté au routeur** : un appareil suivi a rejoint le réseau (quelqu'un est rentré). Filtre sur un appareil ; variables : nom de l'appareil, adresse MAC, adresse IP.
- **Appareil parti du routeur** : un appareil suivi n'est plus vu depuis le délai d'absence (quelqu'un est parti). Même filtre, mêmes variables.
- **Appareil inconnu connecté** : un appareil que vous n'avez pas ajouté à Gladys rejoint le réseau pour la première fois depuis le démarrage de l'intégration — pratique pour être prévenu d'un invité ou d'un intrus. Variables : nom, MAC, IP.
- **Routeur en ligne ou injoignable** : l'intégration a perdu ou retrouvé la connexion au routeur. Filtre sur l'état ; variables : état (`online` / `offline`) et erreur.

Un redémarrage de l'intégration ne déclenche rien : la première lecture fixe seulement les états.

**Actions de scène**

- **Lire le routeur maintenant** : lit les appareils connectés sans attendre la prochaine lecture. Sorties : nombre d'appareils connectés, nombre d'appareils suivis présents.
- **Vérifier un appareil** : lit le routeur et indique si l'appareil choisi est connecté. Sorties : connecté (oui/non), adresse IP.

**Widget de tableau de bord**

- **Réseau de la maison** : le nombre d'appareils connectés, combien d'appareils suivis sont à la maison, l'état du routeur et la présence de chaque appareil suivi, avec un bouton **Actualiser**.

## Aide

Une question ou un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/prohand/gladys-tomato/issues).
