// ============================================================================
// ESTOMATERAPIA - AMBULATÓRIO AZUL (HOSPITAL GETÚLIO VARGAS - TERESINA/PI)
// Arquivo: js/impressao.js
// Preparação da ficha ativa e acionamento da impressão limpa
// ============================================================================

const ImpressaoService = {
  fichaAtiva: "historico",

  definirFichaAtiva(chaveFicha) {
    this.fichaAtiva = chaveFicha;

    document.querySelectorAll(".aba-btn").forEach((btn) => {
      const ativa = btn.getAttribute("data-ficha") === chaveFicha;
      btn.classList.toggle("ativa", ativa);
      btn.setAttribute("aria-selected", ativa ? "true" : "false");
    });

    document.querySelectorAll(".ficha-painel").forEach((painel) => {
      const ativa = painel.getAttribute("data-ficha-painel") === chaveFicha;
      painel.classList.toggle("ativa", ativa);
    });
  },

  prepararEImprimir(chaveFichaOpcional) {
    const chave = chaveFichaOpcional || this.fichaAtiva || "historico";
    this.definirFichaAtiva(chave);

    if (window.AssinaturaService) {
      window.AssinaturaService.sincronizarPreviewImpressao(chave);
    }

    // Atualiza nome e COREN na linha de assinatura da ficha ativa antes de imprimir
    const perfil = window.PerfilProfissionalService ? window.PerfilProfissionalService.perfilAtual : null;
    const inputNome = document.getElementById(`${chave === "curativo" ? "cur" : "hist"}-profissional-nome`);
    const inputCoren = document.getElementById(`${chave === "curativo" ? "cur" : "hist"}-profissional-coren`);

    const nomeFinal = (inputNome && inputNome.value.trim()) || (perfil && perfil.nome_completo) || "Enfermeiro(a) Responsável";
    const corenFinal = (inputCoren && inputCoren.value.trim()) || (perfil && perfil.coren) || "COREN";

    const legenda = document.getElementById(`legenda-assinatura-${chave}`);
    if (legenda) {
      legenda.textContent = `${nomeFinal} — ${corenFinal} | Ambulatório Azul - HGV`;
    }

    setTimeout(() => {
      window.print();
    }, 120);
  }
};

window.ImpressaoService = ImpressaoService;
