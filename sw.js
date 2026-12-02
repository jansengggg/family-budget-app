self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',()=>{});
self.addEventListener('push',e=>{e.waitUntil(self.registration.showNotification('Family Budget',{body:'You have a Family Budget notification. Sign in to review.',icon:'icon-192.png',tag:'fb-generic'}));});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.openWindow(new URL('./',self.registration.scope).href));});
