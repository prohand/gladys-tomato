// Shared test data: a Tomato `update.cgi?exec=devlist` answer, as FreshTomato
// writes it, and a complete configuration.

export const CONFIG = {
  host: '192.168.1.1',
  username: 'admin',
  password: 'p@ss word',
  http_id: 'TID0123456789abcdef',
};

export const DEVLIST_RESPONSE = [
  "arplist = [['192.168.1.20','AA:AA:AA:AA:AA:01','br0'],['192.168.1.21','AA:AA:AA:AA:AA:02','br0'],['192.168.1.30','BB:BB:BB:BB:BB:01','br0'],['192.168.1.99','00:00:00:00:00:00','br0']];",
  'wlnoise = [-91,-92];',
  "dhcpd_static = 'BB:BB:BB:BB:BB:01<192.168.1.30<nas<0>'.split('>');",
  "wldev = [['eth1','AA:AA:AA:AA:AA:01',-56,0,0,3600,1],['eth2','AA:AA:AA:AA:AA:02',-70,0,0,60,2]];",
  "dhcpd_lease = [['Alice\\'s phone','192.168.1.20','AA:AA:AA:AA:AA:01','1 day, 02:00:00'],['*','','AA:AA:AA:AA:AA:02','0 days, 00:10:00'],['nas','192.168.1.30','BB:BB:BB:BB:BB:01','0 days, 23:00:00']];",
  '',
].join('\n');

/** A devlist answer listing these Wi-Fi clients: `[[mac, hostname], ...]`. */
export function devlistOf(clients) {
  const wldev = clients.map(([mac]) => `['eth1','${mac}',-60,0,0,10,1]`).join(',');
  const leases = clients
    .map(([mac, name], index) => `['${name}','192.168.1.${20 + index}','${mac}','1 day']`)
    .join(',');
  return `arplist = [];\nwldev = [${wldev}];\ndhcpd_lease = [${leases}];\n`;
}
