// Sacola do muzzaempanadas.com.br. O servidor (muzza-gestao, /api/empanadas) manda
// preço, o que está em falta e o horário; aqui só se monta o pedido.
// Servidor fora ou pedidos desligados → a página segue como vitrine.
(() => {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const API = (local && new URLSearchParams(location.search).get('api')) || 'https://reservas.muzzapizzas.com/api/empanadas';
  const vit = document.querySelector('.vit');
  const rs = (v) => 'R$ ' + Number(v).toFixed(2).replace('.', ',').replace(',00', '');
  const el = (tag, props = {}, ...filhos) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...filhos.filter((f) => f != null && f !== false)); return e;
  };
  const nova = () => (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));
  let menu; let sacola = []; let chave = nova(); let enviando = false;
  const ped = { modo: 'retirada', nome: '', tel: '', forma: '', troco: '', obs: '', cep: '', rua: '', numero: '', bairro: '', complemento: '' };
  const total = () => sacola.reduce((s, l) => s + l.preco * l.qtd, 0);
  const mudou = () => { chave = nova(); barra(); };

  const botaoSacola = el('button', { className: 'barra-sacola', hidden: true, onclick: () => abrirSacola() });
  const folha = el('dialog', { className: 'folha' });
  vit.append(botaoSacola, folha);
  folha.addEventListener('click', (e) => { if (e.target === folha) folha.close(); });

  function barra() {
    const n = sacola.reduce((s, l) => s + l.qtd, 0);
    botaoSacola.hidden = !n;
    botaoSacola.replaceChildren(el('span', { textContent: `Ver sacola (${n})` }), el('span', { textContent: rs(total()) }));
  }
  function mostrar(titulo, ...corpo) {
    const topo = folha.scrollTop; const mesma = folha.open && folha.dataset.t === titulo;
    folha.dataset.t = titulo; folha.setAttribute('aria-label', titulo);
    folha.replaceChildren(
      el('div', { className: 'cab' }, el('h2', { className: 'anton', textContent: titulo }), el('button', { className: 'x', textContent: '✕', ariaLabel: 'Fechar', onclick: () => folha.close() })),
      el('div', { className: 'corpo' }, ...corpo));
    if (!folha.open) folha.showModal();
    folha.scrollTop = mesma ? topo : 0;
  }
  const qtd = (n, menos, mais, podeMais = true, nome = '') => el('div', { className: 'dir' },
    el('button', { className: 'qt', textContent: '−', disabled: n < 1, ariaLabel: `Tirar ${nome}`, onclick: menos }), el('b', { className: 'n', textContent: n }),
    el('button', { className: 'qt', textContent: '+', disabled: !podeMais, ariaLabel: `Somar ${nome}`, onclick: mais }));

  function somar(item, escolhas, detalhe) {
    const igual = sacola.find((l) => l.codigo === item.codigo && l.detalhe === detalhe);
    if (igual) igual.qtd = Math.min(30, igual.qtd + 1);
    else sacola.push({ codigo: item.codigo, nome: item.nome, preco: item.preco, qtd: 1, escolhas, detalhe });
    mudou();
  }
  function montarCombo(c, conta = c.escolhas.map(() => ({}))) {
    const soma = (g) => Object.values(conta[g]).reduce((a, b) => a + b, 0);
    const pronto = c.escolhas.every((g, i) => soma(i) === g.qtd);
    mostrar(c.nome, ...c.escolhas.flatMap((g, i) => [
      el('h3', { className: 'anton' }, el('span', { textContent: g.titulo }), el('span', { textContent: `${soma(i)}/${g.qtd}` })),
      el('div', {}, ...g.opcoes.map((o) => {
        const n = conta[i][o.id] || 0; const mexe = (d) => () => { conta[i][o.id] = n + d; montarCombo(c, conta); };
        return el('div', { className: 'li' }, el('span', { textContent: o.nome }), qtd(n, mexe(-1), mexe(1), soma(i) < g.qtd, o.nome));
      })),
    ]), el('button', { className: 'btn navy', disabled: !pronto, textContent: pronto ? `Botar na sacola · ${rs(c.preco)}` : 'Escolhe os sabores', onclick: () => {
      const escolhas = conta.map((m) => Object.entries(m).flatMap(([id, n]) => Array(n).fill(id)));
      const detalhe = c.escolhas.map((g, i) => g.opcoes.filter((o) => conta[i][o.id]).map((o) => `${conta[i][o.id]}x ${o.nome}`).join(', ')).join(' + ');
      somar(c, escolhas, detalhe); folha.close();
    } }));
  }

  const campo = (rotulo, k, p = {}) => el('label', {}, rotulo, el('input', { type: 'text', value: ped[k], maxLength: 80, ...p, oninput: (e) => { ped[k] = e.target.value; } }));
  const opcoes = (k, lista) => el('div', { className: 'ops' }, ...lista.map(([v, t]) => {
    const b = el('button', { type: 'button', textContent: t, onclick: () => { ped[k] = v; abrirSacola(); } }); b.setAttribute('aria-pressed', String(ped[k] === v)); return b;
  }));
  function abrirSacola(erro) {
    if (!sacola.length) { folha.close(); return; }
    const entrega = ped.modo === 'entrega' && menu.entrega; const janela = entrega ? menu.entrega : menu.retirada;
    const taxa = entrega ? menu.taxaEntrega : 0;
    const msg = erro && el('div', { className: 'erro', textContent: erro, role: 'alert' });
    mostrar('Tua sacola',
      el('div', {}, ...sacola.map((l) => el('div', { className: 'li' },
        el('span', {}, l.nome, el('small', { textContent: [l.detalhe, rs(l.preco * l.qtd)].filter(Boolean).join(' · ') })),
        qtd(l.qtd, () => { l.qtd--; sacola = sacola.filter((x) => x.qtd); mudou(); abrirSacola(); }, () => { l.qtd++; mudou(); abrirSacola(); }, l.qtd < 30, l.nome)))),
      menu.entrega && opcoes('modo', [['retirada', 'Retirar na loja'], ['entrega', 'Receber em casa']]),
      !entrega && el('div', { className: 'aviso', textContent: 'Retirada na janelinha: Rua Miguel Tostes, 997, Rio Branco.' }),
      ...(entrega ? [campo('CEP', 'cep', { inputMode: 'numeric', autocomplete: 'postal-code', maxLength: 9 }), campo('Rua', 'rua'), campo('Número', 'numero', { inputMode: 'numeric', maxLength: 10 }), campo('Complemento', 'complemento'), campo('Bairro', 'bairro')] : []),
      campo('Teu nome', 'nome', { autocomplete: 'name', maxLength: 40 }),
      campo('WhatsApp com DDD', 'tel', { type: 'tel', autocomplete: 'tel-national', placeholder: '51 99999-9999', maxLength: 20 }),
      campo('Observação (se precisar)', 'obs', { maxLength: 140 }),
      el('h3', { className: 'anton', textContent: entrega ? 'Pagas na entrega' : 'Pagas na retirada' }),
      opcoes('forma', [['credito', 'Crédito'], ['debito', 'Débito'], ['dinheiro', 'Dinheiro']]),
      ped.forma === 'dinheiro' && campo('Troco para quanto? (se precisar)', 'troco', { inputMode: 'decimal', maxLength: 8 }),
      sacola.some((l) => /corona|stella|jogo/i.test(l.nome)) && el('div', { className: 'aviso', textContent: 'Cerveja só para maiores de 18. Pedimos documento.' }),
      taxa > 0 && el('div', { className: 'li' }, el('span', { textContent: 'Entrega' }), el('span', { textContent: rs(taxa) })),
      el('div', { className: 'tot' }, el('span', { textContent: 'TOTAL' }), el('span', { textContent: rs(total() + taxa) })),
      !janela.aberto && el('div', { className: 'aviso', textContent: `Agora estamos fechados. Pedidos de segunda a sábado, das ${janela.inicio.replace(':00', 'h').replace(':', 'h')} às ${janela.fim.replace(':', 'h')}.` }),
      msg,
      el('button', { className: 'btn navy', disabled: enviando || !janela.aberto, textContent: enviando ? 'Enviando…' : 'Fazer o pedido', onclick: enviar }));
    if (msg) msg.scrollIntoView({ block: 'center' });
  }
  async function enviar() {
    if (enviando) return;
    enviando = true; abrirSacola(); let erro;
    try {
      const r = await fetch(`${API}/pedido`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        chave, modo: menu.entrega ? ped.modo : 'retirada', linhas: sacola.map(({ codigo, qtd: q, escolhas }) => ({ codigo, qtd: q, escolhas })),
        cliente: { nome: ped.nome, tel: ped.tel }, obs: ped.obs, endereco: { cep: ped.cep, rua: ped.rua, numero: ped.numero, bairro: ped.bairro, complemento: ped.complemento },
        pagamento: { tipo: ped.forma, trocoPara: ped.troco.replace(/[^\d,.]/g, '').replace(',', '.') } }) });
      const b = await r.json();
      if (!r.ok) { erro = b.error || 'Não deu pra enviar. Tenta de novo.'; if (r.status === 400) await carregar(); } else {
        enviando = false; sacola = []; mudou();
        mostrar('¡Listo! Pedido feito', el('p', { textContent: 'Teu número é', style: 'text-align:center;font-weight:800;margin:0' }), el('div', { className: 'numero', textContent: b.numero }),
          el('div', { className: 'aviso', textContent: b.modo === 'entrega' ? `Vai pro teu endereço. Total ${rs(b.total)}, pago na entrega.` : `Mostra esse número na janelinha: Rua Miguel Tostes, 997. Total ${rs(b.total)}, pago na retirada.` }),
          el('button', { className: 'btn navy', textContent: 'Fechar', onclick: () => folha.close() }));
        return;
      }
    } catch { erro = 'A internet falhou. Toca de novo: o pedido não sai repetido.'; }
    enviando = false; abrirSacola(erro);
  }

  function pintar() {
    const porId = new Map([...menu.itens, ...menu.combos].map((i) => [i.id, i]));
    for (const card of document.querySelectorAll('.card[data-id]')) {
      const i = porId.get(card.dataset.id); const falta = !i || i.agotado;
      card.querySelectorAll('.mais,.tag-ago').forEach((x) => x.remove());
      card.classList.toggle('agotado', falta);
      if (falta) { card.onclick = null; card.append(el('span', { className: 'tag-ago mono', textContent: 'Agotado hoy' })); continue; }
      const p = card.querySelector('.p'); if (p) p.textContent = rs(i.preco).replace('R$ ', 'R$');
      const add = () => (i.escolhas ? montarCombo(i) : somar(i));
      card.onclick = add;
      card.append(el('button', { className: 'mais', textContent: '+', ariaLabel: `Adicionar ${i.nome}`, onclick: (e) => { e.stopPropagation(); add(); } }));
    }
  }
  async function carregar() {
    const r = await fetch(`${API}/menu`, { cache: 'no-store' }); const m = await r.json();
    if (!r.ok || !m.ligado) return false;
    menu = m; pintar(); return true;
  }
  carregar().then((ok) => {
    if (!ok) return;
    document.querySelectorAll('[data-pedir]').forEach((a) => { a.href = '#combos'; });
    document.querySelectorAll('[data-como]').forEach((x) => { x.textContent = menu.entrega ? 'Pede aqui no site: retira na janelinha ou recebe em casa.' : 'Pede aqui no site e retira na janelinha, ao lado da Muzza Argentina.'; });
    document.querySelectorAll('[data-quando]').forEach((x) => { x.replaceChildren(el('b', { textContent: 'Pedidos' }), ' · segunda a sábado, 11h às 22h30'); });
    if (!menu.entrega) document.querySelectorAll('[data-faixa]').forEach((x) => { x.textContent = 'Pede e retira'; });
    setInterval(() => { if (!folha.open && !document.hidden) carregar().catch(() => {}); }, 120000);
  }).catch(() => {});
})();
