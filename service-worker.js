/* PWA de uso profissional. Sem armazenamento offline de fichas ou dados pessoais. */
"use strict";
self.addEventListener("install", function (event) {
  event.waitUntil(self.skipWaiting());
});
self.addEventListener("activate", function (event) {
  event.waitUntil(self.clients.claim());
});
self.addEventListener("fetch", function (event) {
  const req = event.request;
  const url = new URL(req.url);
  // Nenhum cache de API, autenticação, arquivos, formulários ou prontuários.
  if (req.method !== "GET" || req.mode !== "navigate" ||
      url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  event.respondWith(fetch(req, {cache:"no-store"}).catch(function () {
    return new Response('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Curativo Azul</title><body style="font:17px system-ui;color:#103457;padding:30px;max-width:600px;margin:auto"><h1>Curativo Azul</h1><h2>Sem conexão</h2><p>Conecte-se à internet para acessar o sistema profissional. Os prontuários não ficam disponíveis offline.</p><a href="./index.html">Tentar novamente</a></body></html>', {status:503, headers:{"Content-Type":"text/html; charset=UTF-8","Cache-Control":"no-store"}});
  }));
});
