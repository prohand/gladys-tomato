# Tomato

Detección de presencia por los dispositivos conectados a un router con firmware **Tomato** (Tomato, FreshTomato, AdvancedTomato, Tomato by Shibby). Gladys lee la lista de dispositivos del router en su red local: cuando su móvil se conecta al Wi-Fi, está en casa; cuando lleva unos minutos desaparecido, se ha ido. Sin nube, sin cuenta.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Tomato** y haga clic en **Instalar**.
3. Espere a que el contenedor arranque: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** de la integración:

| Campo                                     | Qué indicar                                                                                                             |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Dirección del router                      | Dirección IP o nombre del router, p. ej. `192.168.1.1`.                                                                 |
| Puerto                                    | Déjelo vacío: 80, o 443 con HTTPS.                                                                                      |
| Usar HTTPS                                | Actívelo si abre la interfaz del router con `https://`.                                                                 |
| Verificar el certificado HTTPS            | Desactívelo para el certificado autofirmado de la mayoría de routers.                                                   |
| Usuario / Contraseña                      | El acceso a la interfaz web del router.                                                                                 |
| http_id                                   | El token anti-CSRF de la interfaz del router (ver más abajo).                                                           |
| Intervalo de lectura                      | Frecuencia de lectura del router, en segundos (30 por defecto).                                                         |
| Retraso de ausencia                       | Segundos sin ver un dispositivo antes de considerarlo ausente (180 por defecto: los móviles en reposo salen del Wi-Fi). |
| Seguir también los dispositivos por cable | Desactivado: solo cuentan los clientes Wi-Fi. Activado: también cuentan los hosts de la tabla ARP del router.           |

**Encontrar el http_id**: inicie sesión en la interfaz web del router, abra el código fuente de la página (clic derecho → _Ver código fuente_, o `Ctrl+U`) y busque `http_id`. Copie el valor que sigue, que empieza por `TID` (p. ej. `TID1a2b3c4d5e6f7a8b`).

Guarde y pulse **Probar la conexión**: la integración indica cuántos dispositivos están conectados al router. Un problema (contraseña errónea, http_id incorrecto, router inaccesible) se explica bajo el botón y en el estado de conexión.

## Uso

1. Abra la pestaña **Descubrimiento**: cada dispositivo conectado al router aparece con su nombre DHCP (o su dirección MAC).
2. Añada los dispositivos que quiera seguir, normalmente el móvil de cada miembro del hogar.
3. Cada dispositivo tiene un sensor de **presencia**. Mientras el dispositivo está conectado, Gladys recibe cada minuto un valor «visto»; cuando se va, los valores se detienen. Úselo con la acción de escena de Gladys **Comprobar la presencia de un usuario** para marcar a un usuario como ausente tras unos minutos sin su móvil.

Los dispositivos se identifican por su dirección MAC. Los móviles que usan una dirección Wi-Fi «privada» (aleatoria) pueden cambiarla: desactive esa opción en el móvil para la red de casa.

## Escenas y paneles

**Disparadores de escena**

- **Dispositivo conectado al router**: un dispositivo seguido se unió a la red (alguien llegó a casa). Filtro por dispositivo; variables: nombre del dispositivo, dirección MAC, dirección IP.
- **Dispositivo salió del router**: un dispositivo seguido no se ve desde el retraso de ausencia (alguien se fue). Mismo filtro, mismas variables.
- **Dispositivo desconocido conectado**: un dispositivo que no añadió a Gladys se unió a la red por primera vez desde el inicio de la integración — útil para enterarse de un invitado o un intruso. Variables: nombre, MAC, IP.
- **Router en línea o inaccesible**: la integración perdió o recuperó la conexión con el router. Filtro por estado; variables: estado (`online` / `offline`) y error.

Un reinicio de la integración no dispara nada: la primera lectura solo fija los estados.

**Acciones de escena**

- **Leer el router ahora**: lee los dispositivos conectados sin esperar a la próxima lectura. Salidas: número de dispositivos conectados, número de dispositivos seguidos en casa.
- **Comprobar un dispositivo**: lee el router e indica si el dispositivo elegido está conectado. Salidas: conectado (sí/no), dirección IP.

**Widget de panel**

- **Red de casa**: el número de dispositivos conectados, cuántos dispositivos seguidos están en casa, el estado del router y la presencia de cada dispositivo seguido, con un botón **Actualizar**.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/prohand/gladys-tomato/issues).
