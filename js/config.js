// ============================================================================
// ESTOMATERAPIA - AMBULATÓRIO AZUL (HOSPITAL GETÚLIO VARGAS - TERESINA/PI)
// Arquivo: js/config.js
// Configuração do cliente Supabase e constantes da aplicação
// ============================================================================

const SUPABASE_URL = "https://avnozavigfpptkupzhfq.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_8uC_g0CfQhGeoLUR2Q6bDQ_fB9VMi73";

const ROTAS_SISTEMA = {
  login: "index.html",
  painel: "ambulatorio.html"
};

const TABELAS_DB = {
  perfis: "perfis_profissionais",
  pacientes: "pacientes",
  historico: "historico_feridas",
  curativo: "fichas_curativo"
};

// Cria o cliente Supabase globalmente (requer o SDK @supabase/supabase-js carregado no HTML)
if (!window.supabase || typeof window.supabase.createClient !== "function") {
  console.error("SDK do Supabase não foi carregado antes de js/config.js.");
}

window.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function dataLocal(d = new Date()) { return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }

// Desativado até avaliação institucional e homologação em projeto separado.
window.HGV_FOTOS_ATIVADAS = false;
