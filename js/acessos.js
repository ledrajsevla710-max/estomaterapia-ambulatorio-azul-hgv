/* Shared helpers; authorization is enforced in PostgreSQL, not these controls. */
const Acessos = {
  async usuario() {
    const { data, error } = await window.sb.auth.getUser();
    if (error || !data.user) return null;
    return data.user;
  },
  async papel(id) {
    const {data,error}=await window.sb.from("profissionais_autorizados").select("papel").eq("user_id",id).maybeSingle();
    if(error) throw Error("Não foi possível verificar a autorização.");
    return data?.papel || null;
  },
  async entrar(email,password){
    const {data,error}=await window.sb.auth.signInWithPassword({email:email.trim(),password});
    if(error) throw Error("Não foi possível entrar. Confira e-mail, senha e confirmação de e-mail.");
    return data.user;
  },
  mensagem(el,txt,tipo="sucesso"){el.textContent=txt;el.className="alerta ativo alerta-"+tipo;},
  elemento(tag,txt,classe){const e=document.createElement(tag);e.textContent=txt;if(classe)e.className=classe;return e;},
  estados:{pendente:"Pendente",aprovado:"Aprovado",rejeitado:"Rejeitado",suspenso:"Suspenso",profissional:"Profissional",administrador:"Administrador"}
};
