// Nenhum dado financeiro fica guardado aqui. Só recebe o aviso e abre o app.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => { let d = {}; try { d = e.data.json(); } catch { /* aviso sem texto */ } e.waitUntil(self.registration.showNotification(d.titulo || 'Financeiro', { body: d.texto || 'Abra para ver a conta do dia.', icon: 'icone-180.png', tag: 'conta-do-dia' })); });
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then((c) => (c[0] ? c[0].focus() : self.clients.openWindow('./')))); });
