/* Instalação PWA. Não altera a autenticação nem armazena dados clínicos. */
(function () {
  "use strict";
  const area = document.getElementById("app-install");
  const button = document.getElementById("app-install-btn");
  const help = document.getElementById("app-install-ajuda");
  if (!area || !button || !help) return;
  let pending = null;
  let installed = false;
  const standalone = window.matchMedia("(display-mode: standalone)");
  function updateVisibility() {
    area.hidden = installed || standalone.matches || navigator.standalone === true;
  }
  function showHelp(message) {
    help.textContent = message;
    help.hidden = false;
    button.setAttribute("aria-expanded", "true");
  }
  function hideHelp() {
    help.hidden = true;
    button.setAttribute("aria-expanded", "false");
  }
  function manualHelp() {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (ios) return "No iPhone ou iPad, abra este site no Safari, toque em Compartilhar e escolha Adicionar à Tela de Início. Depois confirme Adicionar.";
    if (/Android/i.test(navigator.userAgent)) return "No Android, abra este site no Chrome. No menu de três pontos (⋮), escolha Instalar aplicativo ou Adicionar à tela inicial. Se estiver em um navegador interno, abra no Chrome primeiro.";
    return "No computador, procure o ícone de instalação na barra de endereço ou abra o menu do navegador e escolha Instalar aplicativo. No celular, use o menu do Chrome ou Compartilhar no Safari.";
  }
  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    pending = event;
    installed = false;
    hideHelp();
    updateVisibility();
  });
  window.addEventListener("appinstalled", function () {
    pending = null;
    installed = true;
    hideHelp();
    updateVisibility();
  });
  if (standalone.addEventListener) standalone.addEventListener("change", updateVisibility);
  updateVisibility();
  button.addEventListener("click", async function () {
    if (!pending) {
      if (help.hidden) showHelp(manualHelp()); else hideHelp();
      return;
    }
    const prompt = pending;
    pending = null;
    button.disabled = true;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice && choice.outcome === "accepted") {
        showHelp("Conclua a instalação na janela do navegador. Depois abra o ícone Curativo Azul na tela inicial.");
      } else {
        showHelp("Instalação não concluída. " + manualHelp());
      }
    } catch (_) {
      showHelp(manualHelp());
    } finally {
      button.disabled = false;
    }
  });
  if ("serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register("./service-worker.js", { scope: "./" }).catch(function () {
      // O menu manual continua disponível caso o navegador bloqueie a instalação.
    });
  }
})();
