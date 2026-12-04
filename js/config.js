// ============================================================================
// ESTOMATERAPIA - AMBULATÓRIO AZUL (HOSPITAL GETÚLIO VARGAS - TERESINA/PI)
// Arquivo: js/config.js
// Configuração do cliente Supabase e constantes da aplicação
// ============================================================================

const SUPABASE_URL = "https://SUA_URL_DO_SUPABASE.supabase.co";
const SUPABASE_ANON_KEY = "SUA_ANON_KEY_DO_SUPABASE";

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
