// ============================================================================
// ESTOMATERAPIA - AMBULATÓRIO AZUL (HOSPITAL GETÚLIO VARGAS - TERESINA/PI)
// Arquivo: js/assinatura.js
// Campo de assinatura na base da ficha (desenho, limpeza, carregamento e impressão)
// ============================================================================

const AssinaturaService = {
  instancias: {},

  registrarCanvas(chave, canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;

    const ctx = canvas.getContext("2d");
    const estado = {
      chave,
      canvas,
      ctx,
      desenhando: false,
      geracao: 0,
      temAssinatura: false,
      ultimoX: 0,
      ultimoY: 0
    };

    const ajustarResolucao = () => {
      const rect = canvas.getBoundingClientRect();
      const largura = rect.width > 0 ? rect.width : 520;
      const altura = rect.height > 0 ? rect.height : 130;
      const ratio = window.devicePixelRatio || 1;

      const imagemAnterior = estado.temAssinatura ? canvas.toDataURL("image/png") : null;

      canvas.width = Math.round(largura * ratio);
      canvas.height = Math.round(altura * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#0f172a";

      if (imagemAnterior) {
        const geracao=estado.geracao;
        const img = new Image();
        img.onload = () => {
          if(estado.geracao===geracao)ctx.drawImage(img, 0, 0, largura, altura);
        };
        img.src = imagemAnterior;
      }
    };

    ajustarResolucao();
    window.addEventListener("resize", ajustarResolucao);

    const obterCoordenadas = (evento) => {
      const rect = canvas.getBoundingClientRect();
      const ponto = evento.touches && evento.touches.length > 0
        ? evento.touches[0]
        : evento.changedTouches && evento.changedTouches.length > 0
          ? evento.changedTouches[0]
          : evento;

      return {
        x: ponto.clientX - rect.left,
        y: ponto.clientY - rect.top
      };
    };

    const iniciarTraco = (evento) => {
      evento.preventDefault();
      const { x, y } = obterCoordenadas(evento);
      estado.geracao++;
      estado.desenhando = true;
      estado.ultimoX = x;
      estado.ultimoY = y;
      ctx.beginPath();
      ctx.moveTo(x, y);
    };

    const moverTraco = (evento) => {
      if (!estado.desenhando) return;
      evento.preventDefault();
      const { x, y } = obterCoordenadas(evento);
      ctx.lineTo(x, y);
      ctx.stroke();
      estado.ultimoX = x;
      estado.ultimoY = y;
      estado.temAssinatura = true;
    };

    const encerrarTraco = (evento) => {
      if (!estado.desenhando) return;
      evento.preventDefault();
      estado.desenhando = false;
      ctx.closePath();
      this.sincronizarPreviewImpressao(chave);
    };

    canvas.addEventListener("pointerdown", iniciarTraco);
    canvas.addEventListener("pointermove", moverTraco);
    window.addEventListener("pointerup", encerrarTraco);

    canvas.addEventListener("pointercancel", encerrarTraco);

    this.instancias[chave] = estado;
    return estado;
  },

  limpar(chave) {
    const estado = this.instancias[chave];
    if (!estado) return;

    estado.geracao++;
    estado.desenhando=false;
    estado.ultimoX=estado.ultimoY=0;
    // Limpa todos os pixels, inclusive em canvas oculto ou com densidade alta.
    estado.ctx.save();
    estado.ctx.setTransform(1,0,0,1,0,0);
    estado.ctx.clearRect(0,0,estado.canvas.width,estado.canvas.height);
    estado.ctx.restore();
    estado.ctx.beginPath();
    estado.temAssinatura = false;
    this.sincronizarPreviewImpressao(chave);
  },

  carregarImagem(chave, dataUrl) {
    const estado = this.instancias[chave];
    if (!estado) return;

    this.limpar(chave);
    if (!dataUrl) return;

    const rect = estado.canvas.getBoundingClientRect();
    const largura = rect.width > 0 ? rect.width : 520;
    const altura = rect.height > 0 ? rect.height : 130;

    if(!/^data:image\/(png|jpeg|webp);base64,/i.test(dataUrl)) return;
    const geracao=estado.geracao;
    const img = new Image();
    img.onload = () => {
      if(estado.geracao!==geracao)return;
      estado.ctx.drawImage(img, 0, 0, largura, altura);
      estado.temAssinatura = true;
      this.sincronizarPreviewImpressao(chave);
    };
    img.src = dataUrl;
  },

  obterImagem(chave) {
    const estado = this.instancias[chave];
    if (!estado || !estado.temAssinatura) return null;
    return estado.canvas.toDataURL("image/png");
  },

  sincronizarPreviewImpressao(chave) {
    const imgPreview = document.getElementById(`assinatura-img-${chave}`);
    if (!imgPreview) return;
    const dataUrl = this.obterImagem(chave);
    if (dataUrl) {
      imgPreview.src = dataUrl;
      imgPreview.classList.remove("oculto");
    } else {
      imgPreview.removeAttribute("src");
      imgPreview.classList.add("oculto");
    }
  }
};

window.AssinaturaService = AssinaturaService;
