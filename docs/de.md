# Tomato

Anwesenheitserkennung über die Geräte, die mit einem Router mit **Tomato**-Firmware verbunden sind (Tomato, FreshTomato, AdvancedTomato, Tomato by Shibby). Gladys liest die Geräteliste des Routers in Ihrem lokalen Netzwerk: Verbindet sich Ihr Handy mit dem WLAN, sind Sie zu Hause; ist es seit einigen Minuten verschwunden, sind Sie gegangen. Keine Cloud, kein Konto.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Tomato** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Reiter **Konfiguration** der Integration:

| Feld                                 | Eingabe                                                                                                                |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Routeradresse                        | IP-Adresse oder Hostname des Routers, z. B. `192.168.1.1`.                                                             |
| Port                                 | Leer lassen: 80, oder 443 mit HTTPS.                                                                                   |
| HTTPS verwenden                      | Aktivieren, wenn Sie die Routeroberfläche mit `https://` öffnen.                                                       |
| HTTPS-Zertifikat prüfen              | Für das selbstsignierte Zertifikat der meisten Router deaktivieren.                                                    |
| Benutzername / Passwort              | Die Anmeldung der Router-Weboberfläche.                                                                                |
| http_id                              | Das Anti-CSRF-Token der Routeroberfläche (siehe unten).                                                                |
| Abfrageintervall                     | Wie oft der Router gelesen wird, in Sekunden (standardmäßig 30).                                                       |
| Abwesenheitsverzögerung              | Sekunden ohne Sichtung, bevor ein Gerät als abwesend gilt (standardmäßig 180: Handys verlassen im Ruhemodus das WLAN). |
| Auch kabelgebundene Geräte verfolgen | Aus: nur WLAN-Clients zählen. Ein: auch die Hosts der ARP-Tabelle des Routers zählen.                                  |

**Die http_id finden**: Melden Sie sich an der Router-Weboberfläche an, öffnen Sie den Quelltext der Seite (Rechtsklick → _Seitenquelltext anzeigen_ oder `Strg+U`) und suchen Sie nach `http_id`. Kopieren Sie den folgenden Wert, der mit `TID` beginnt (z. B. `TID1a2b3c4d5e6f7a8b`).

Speichern Sie und klicken Sie auf **Verbindung testen**: Die Integration zeigt, wie viele Geräte mit dem Router verbunden sind. Ein Problem (falsches Passwort, falsche http_id, Router nicht erreichbar) wird unter der Schaltfläche und im Verbindungsstatus erklärt.

## Verwendung

1. Öffnen Sie den Reiter **Erkennung**: Jedes mit dem Router verbundene Gerät wird mit seinem DHCP-Hostnamen (oder seiner MAC-Adresse) aufgeführt.
2. Fügen Sie die Geräte hinzu, die Sie verfolgen möchten – meist das Handy jedes Haushaltsmitglieds.
3. Jedes Gerät hat einen **Anwesenheitssensor**. Solange das Gerät verbunden ist, erhält Gladys jede Minute einen „gesehen“-Wert; ist es weg, hören die Werte auf. Verwenden Sie ihn mit der Gladys-Szenenaktion **Anwesenheit eines Benutzers prüfen**, um einen Benutzer nach einigen Minuten ohne Handy als abwesend zu markieren.

Die Geräte werden über ihre MAC-Adresse erkannt. Handys mit „privater“ (zufälliger) WLAN-Adresse können diese ändern: Deaktivieren Sie diese Option auf dem Handy für Ihr Heimnetz.

## Szenen und Dashboards

**Szenenauslöser**

- **Gerät mit dem Router verbunden**: Ein verfolgtes Gerät ist dem Netzwerk beigetreten (jemand ist heimgekommen). Filter auf ein Gerät; Variablen: Gerätename, MAC-Adresse, IP-Adresse.
- **Gerät hat den Router verlassen**: Ein verfolgtes Gerät wurde während der Abwesenheitsverzögerung nicht gesehen (jemand ist gegangen). Gleicher Filter, gleiche Variablen.
- **Unbekanntes Gerät verbunden**: Ein nicht in Gladys hinzugefügtes Gerät ist dem Netzwerk erstmals seit dem Start der Integration beigetreten – praktisch, um vor einem Gast oder Eindringling gewarnt zu werden. Variablen: Name, MAC, IP.
- **Router online oder nicht erreichbar**: Die Integration hat die Verbindung zum Router verloren oder wiederhergestellt. Filter auf den Status; Variablen: Status (`online` / `offline`) und Fehler.

Ein Neustart der Integration löst nichts aus: Die erste Abfrage setzt nur die Zustände.

**Szenenaktionen**

- **Router jetzt lesen**: Liest die verbundenen Geräte, ohne auf die nächste Abfrage zu warten. Ausgaben: Anzahl verbundener Geräte, Anzahl verfolgter Geräte zu Hause.
- **Gerät prüfen**: Liest den Router und meldet, ob das gewählte Gerät verbunden ist. Ausgaben: verbunden (ja/nein), IP-Adresse.

**Dashboard-Widget**

- **Heimnetz**: Anzahl verbundener Geräte, wie viele verfolgte Geräte zu Hause sind, der Routerstatus und die Anwesenheit jedes verfolgten Geräts, mit einer Schaltfläche **Aktualisieren**.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/prohand/gladys-tomato/issues).
