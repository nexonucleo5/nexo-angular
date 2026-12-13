// Verificador_Cor (spec nexo-diretor-cor): mede no Chrome real, por CDP, a cor do menu, do
// cabeçalho e do Menu_Usuario nos quatro perfis e varre as telas do Diretor (layout e console).
//
// Sem dependências: WebSocket nativo do Node (22+) e o Chrome já instalado.
// Pré-requisito: front buildado e API atrás de UMA mesma origem, por exemplo
//   node <servidor-estatico-com-proxy>.js nexo/dist/nexo 4310 http://localhost:8081
// Autenticação real: entra pelo formulário de login com os usuários do seed.
//
// Uso: node scripts/verificar-diretor-cor.mjs [url-base=http://127.0.0.1:4310]
// Ambiente: NEXO_SENHA (padrão 123456) ou NEXO_SENHAS (JSON com uma senha por perfil),
//           NEXO_EVIDENCIAS (pasta das capturas).
// Saída: 0 tudo certo | 1 há falhas de medição | 2 Chrome ausente | 3 página sem cabeçalho em 15 s.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const base = (process.argv[2] ?? 'http://127.0.0.1:4310').replace(/\/$/, '');
const pastaEvidencias = process.env.NEXO_EVIDENCIAS ?? 'C:\\Users\\olafe\\Documents\\nexo-31-evidencias\\spec1-diretor-cor';
const senhas = process.env.NEXO_SENHAS ? JSON.parse(readFileSync(process.env.NEXO_SENHAS, 'utf8').replace(/^\uFEFF/, '')) : {};
const senhaDe = (papel) => senhas[papel] ?? process.env.NEXO_SENHA ?? '123456';
const PAPEIS = ['diretor', 'professor', 'admin', 'aluno'];
const TEMAS = ['claro', 'escuro'];
const LARGURAS = [1366, 390];
const ROTAS = ['/diretor-dashboards', '/alertas', '/evasao', '/monitoramento', '/relatorios', '/inscricoes', '/cadastro',
  '/catalogo', '/catalogo/desafios', '/desafios', '/contas', '/admin-dashboard', '/configuracoes', '/perfil', '/mensagens'];
// Rotas da lista da spec que o roleGuard reserva a outro perfil (aluno): o redirecionamento é o esperado.
const SEM_ACESSO = ['/desafios'];
const ESPERADO = {
  claro: { marca: '#6D28D9', profunda: '#5B21B6' },
  escuro: { marca: '#A78BFA', profunda: '#7C3AED' },
};
if (!existsSync(CHROME)) {
  console.error(`Chrome não encontrado em ${CHROME}`);
  process.exit(2);
}
mkdirSync(pastaEvidencias, { recursive: true });
const falhas = [];
const falhar = (msg) => { falhas.push(msg); console.log('  FALHA: ' + msg); };
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const portaLivre = () => new Promise((ok, erro) => {
  const s = createServer();
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); });
  s.on('error', erro);
});
const pastaTemp = mkdtempSync(join(tmpdir(), 'nexo-verif-cor-'));
const porta = await portaLivre();
const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${porta}`, '--remote-allow-origins=*',
  `--user-data-dir=${pastaTemp}`, '--no-first-run', '--no-default-browser-check',
], { stdio: 'ignore' });
let ws;
async function encerrar(codigo) {
  try { ws?.close(); } catch { /* já fechado */ }
  chrome.kill();
  await esperar(800);
  try { rmSync(pastaTemp, { recursive: true, force: true }); } catch { /* temporário */ }
  process.exit(codigo);
}
// ── Núcleo CDP ──────────────────────────────────────────────────────────────
let seq = 0; const pend = new Map();
let errosConsole = [];
const cdp = (method, params = {}) => new Promise((ok) => {
  const id = ++seq; pend.set(id, ok); ws.send(JSON.stringify({ id, method, params }));
});
const avaliar = async (expr) => (await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
const ate = async (expr, ms = 15000) => {
  const t = Date.now();
  while (Date.now() - t < ms) { if (await avaliar(expr)) return true; await esperar(150); }
  return false;
};
const navegar = (url) => cdp('Page.navigate', { url });
const definirLargura = (w, h = 800) => cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
async function capturar(nome, clip) {
  const r = await cdp('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}) });
  if (r.result?.data) writeFileSync(join(pastaEvidencias, nome + '.png'), Buffer.from(r.result.data, 'base64'));
}
async function forcarHover(sel, ligado) {
  const doc = await cdp('DOM.getDocument', { depth: 0 });
  const no = await cdp('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: sel });
  if (!no.result?.nodeId) return false;
  await cdp('CSS.forcePseudoState', { nodeId: no.result.nodeId, forcedPseudoClasses: ligado ? ['hover'] : [] });
  return true;
}
let alvo;
for (let i = 0; i < 60 && !alvo; i++) {
  try { alvo = await (await fetch(`http://127.0.0.1:${porta}/json/new?about:blank`, { method: 'PUT' })).json(); }
  catch { await esperar(250); }
}
if (!alvo) { console.error('Chrome não respondeu na porta de depuração'); await encerrar(2); }
ws = new WebSocket(alvo.webSocketDebuggerUrl);
await new Promise((ok) => ws.addEventListener('open', ok, { once: true }));
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); return; }
  if (m.method === 'Runtime.exceptionThrown') errosConsole.push('exceção: ' + (m.params.exceptionDetails?.exception?.description ?? m.params.exceptionDetails?.text));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errosConsole.push('console.error: ' + (m.params.args ?? []).map((a) => a.value ?? a.description).join(' ').slice(0, 200));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errosConsole.push('log: ' + m.params.entry.text + ' ' + (m.params.entry.url ?? ''));
});
await cdp('Page.enable'); await cdp('Runtime.enable'); await cdp('Network.enable'); await cdp('DOM.enable'); await cdp('CSS.enable'); await cdp('Log.enable');
await cdp('Network.setBypassServiceWorker', { bypass: true });
// ── Sessão ──────────────────────────────────────────────────────────────────
async function entrar(login) {
  await cdp('Network.clearBrowserCookies');
  await navegar(`${base}/login`);
  await ate("!!document.querySelector('#username')");
  await avaliar('localStorage.clear(); sessionStorage.clear()');
  await navegar(`${base}/login`);
  await ate("!!document.querySelector('#username')");
  for (const [sel, txt] of [['#username', login], ['#password', senhaDe(login)]]) {
    await avaliar(`document.querySelector('${sel}').focus()`);
    await cdp('Input.insertText', { text: txt });
  }
  await avaliar("document.querySelector('button[type=\"submit\"]').click()");
  const ok = await ate("!!document.querySelector('header.top-header') && !location.pathname.startsWith('/login')");
  if (!ok) {
    await capturar(`erro-sem-cabecalho-${login}`);
    console.error(`Página sem header.top-header em 15 s (login ${login}). Captura salva em ${pastaEvidencias}.`);
    await encerrar(3);
  }
  await esperar(800);
}
const definirTema = (tema) => avaliar(`document.documentElement.setAttribute('data-theme', '${tema === 'escuro' ? 'dark' : 'light'}'); true`);
const garantirMenu = async (aberto) => {
  const est = await avaliar("!!document.querySelector('.app-layout.menu-aberto')");
  if (est !== aberto) { await avaliar("document.querySelector('.btn-hamburguer').click()"); await esperar(500); }
};
// ── Medições ────────────────────────────────────────────────────────────────
const FN_COR = `(c) => { const k = document.createElement('canvas').getContext('2d'); k.clearRect(0,0,1,1); k.fillStyle = c; k.fillRect(0,0,1,1); const d = k.getImageData(0,0,1,1).data; return d[3] === 255 ? '#' + [d[0],d[1],d[2]].map(v => v.toString(16).padStart(2,'0')).join('').toUpperCase() : 'rgba(' + d[0] + ',' + d[1] + ',' + d[2] + ',' + (d[3]/255).toFixed(2) + ')'; }`;
const medirLink = (sel) => avaliar(`(() => {
  const cor = ${FN_COR};
  const a = document.querySelector(${JSON.stringify(sel)});
  if (!a) return null;
  const ic = a.querySelector('.ic, i'), sp = a.querySelector('span'), cs = getComputedStyle(a), ci = getComputedStyle(ic);
  return { fundo: cor(cs.backgroundColor), corIcone: cor(ci.color), corTexto: cor(sp ? getComputedStyle(sp).color : cs.color),
           raio: cs.borderRadius, fonte: cs.fontSize, sombra: cs.boxShadow };
})()`);
const medirEstilo = (sel, props) => avaliar(`(() => {
  const cor = ${FN_COR};
  const el = document.querySelector(${JSON.stringify(sel)});
  if (!el) return null;
  const cs = getComputedStyle(el), o = {};
  for (const p of ${JSON.stringify(props)}) { const v = cs[p]; o[p] = /color|background|shadow/i.test(p) && !/shadow/i.test(p) ? cor(v) : v; }
  return o;
})()`);
const INATIVO = 'li:not(:has(.active)) > .sidebar-link', ATIVO = '.sidebar-link.active';
async function medirMenuCabecalho(papel, tema, largura) {
  await definirLargura(largura, 900);
  await definirTema(tema);
  await garantirMenu(true);
  await esperar(500);
  const r = {};
  r.barra = await medirEstilo('.sidebar', ['backgroundColor', 'borderRightColor']);
  r.rodape = await medirEstilo('.sidebar-footer', ['backgroundColor', 'borderTopColor']);
  r.repouso = await medirLink(INATIVO);
  r.ativo = await medirLink(ATIVO);
  const clip = { x: 0, y: 0, width: Math.min(largura, 330), height: 560 };
  await capturar(`${papel}-${tema}-${largura}-menu-repouso`, clip);
  await forcarHover(INATIVO, true); await esperar(450);
  r.hover = await medirLink(INATIVO);
  await capturar(`${papel}-${tema}-${largura}-menu-hover`, clip);
  await forcarHover(INATIVO, false);
  await forcarHover(ATIVO, true); await esperar(450);
  r.ativoHover = await medirLink(ATIVO);
  await forcarHover(ATIVO, false); await esperar(250);
  r.marca = await avaliar(`(() => { const cor = ${FN_COR}; const s = getComputedStyle(document.documentElement); return { marca: cor(s.getPropertyValue('--nx-brand')), profunda: cor(s.getPropertyValue('--nx-brand-deep')) }; })()`);
  // cabeçalho (com o menu fechado em 390 px para não cobrir o topo)
  if (largura < 600) await garantirMenu(false);
  r.cab = await medirEstilo('header.top-header', ['backgroundColor', 'borderBottomColor']);
  r.h2 = await medirEstilo('header.top-header h2', ['color', 'fontFamily']);
  r.riscos = await medirEstilo('.btn-hamburguer span', ['backgroundColor']);
  await forcarHover('.btn-hamburguer', true); await esperar(350);
  r.riscosHover = await medirEstilo('.btn-hamburguer', ['backgroundColor']);
  await forcarHover('.btn-hamburguer', false);
  // Menu_Usuario
  await avaliar("document.querySelector('app-menu-usuario .menu-trigger')?.click()"); await esperar(500);
  r.painel = await medirEstilo('.dropdown-panel', ['backgroundColor', 'borderTopColor']);
  r.nomeUsuario = await medirEstilo('.user-name', ['color']);
  r.divisor = await medirEstilo('.dropdown-divider', ['backgroundColor', 'borderTopColor']);
  r.avatar = await medirEstilo('.avatar-ring', ['backgroundColor', 'borderTopColor']);
  await capturar(`${papel}-${tema}-${largura}-cabecalho-usuario`, { x: 0, y: 0, width: largura, height: 460 });
  await avaliar("document.querySelector('app-menu-usuario .menu-trigger')?.click()"); await esperar(250);
  return r;
}
// Contraste WCAG entre duas cores "#RRGGBB".
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// ── Execução: menu e cabeçalho ──────────────────────────────────────────────
const med = {};
for (const papel of PAPEIS) {
  console.log(`\n=== ${papel} ===`);
  await entrar(papel);
  med[papel] = {};
  for (const tema of TEMAS) for (const largura of LARGURAS) {
    med[papel][`${tema}-${largura}`] = await medirMenuCabecalho(papel, tema, largura);
  }
  // Troca de tema pelo Menu_Usuario, sem recarregar: Claro e depois Escuro, lendo a paleta de cada um.
  await definirLargura(1366, 900); await garantirMenu(true);
  const escolher = async (nome) => {
    await avaliar("document.querySelector('app-menu-usuario .menu-trigger')?.click()"); await esperar(400);
    await avaliar(`[...document.querySelectorAll('.opcao-tema')].find(b => b.textContent.includes('${nome}'))?.click()`); await esperar(900);
    await avaliar("document.body.click()"); await esperar(200);
    return avaliar(`(() => { const cor = ${FN_COR}; return { attr: document.documentElement.getAttribute('data-theme'), cab: cor(getComputedStyle(document.querySelector('header.top-header')).backgroundColor), barra: cor(getComputedStyle(document.querySelector('.sidebar')).backgroundColor), marca: cor(getComputedStyle(document.documentElement).getPropertyValue('--nx-brand')) }; })()`);
  };
  const tClaro = await escolher('Claro'), tEscuro = await escolher('Escuro');
  med[papel].trocaTema = { claro: tClaro, escuro: tEscuro };
  const rc = med[papel]['claro-1366'], re = med[papel]['escuro-1366'];
  if (tClaro.attr !== 'light' || tClaro.cab !== rc.cab.backgroundColor || tClaro.barra !== rc.barra.backgroundColor || tClaro.marca !== ESPERADO.claro.marca) falhar(`${papel}: ao escolher Claro no Menu_Usuario a paleta não ficou clara (${JSON.stringify(tClaro)})`);
  if (tEscuro.attr !== 'dark' || tEscuro.cab !== re.cab.backgroundColor || tEscuro.barra !== re.barra.backgroundColor || tEscuro.marca !== ESPERADO.escuro.marca) falhar(`${papel}: ao escolher Escuro no Menu_Usuario a paleta não ficou escura (${JSON.stringify(tEscuro)})`);
}// ── Comparações ─────────────────────────────────────────────────────────────
console.log('\n=== Comparação (diretor x professor, admin, aluno) ===');
const comparar = (grupo, campos, tema, largura) => {
  const d = med.diretor[`${tema}-${largura}`];
  for (const ref of ['professor', 'admin', 'aluno']) {
    const r = med[ref][`${tema}-${largura}`];
    for (const c of campos) {
      const vd = d[grupo]?.[c], vr = r[grupo]?.[c];
      if (vd !== vr) falhar(`${tema} ${largura}px ${grupo}.${c}: diretor=${vd} ${ref}=${vr}`);
    }
  }
};
for (const tema of TEMAS) for (const largura of LARGURAS) {
  comparar('barra', ['backgroundColor', 'borderRightColor'], tema, largura);
  comparar('rodape', ['borderTopColor'], tema, largura);
  comparar('repouso', ['fundo', 'corIcone', 'corTexto', 'raio', 'fonte'], tema, largura);
  comparar('hover', ['fundo', 'corIcone', 'corTexto'], tema, largura);
  comparar('ativo', ['fundo', 'corIcone', 'corTexto', 'sombra'], tema, largura);
  comparar('ativoHover', ['fundo'], tema, largura);
  comparar('cab', ['backgroundColor', 'borderBottomColor'], tema, largura);
  comparar('h2', ['color', 'fontFamily'], tema, largura);
  comparar('riscos', ['backgroundColor'], tema, largura);
  comparar('riscosHover', ['backgroundColor'], tema, largura);
  comparar('painel', ['backgroundColor', 'borderTopColor'], tema, largura);
  comparar('nomeUsuario', ['color'], tema, largura);
  comparar('divisor', ['backgroundColor'], tema, largura);
  for (const papel of PAPEIS) {
    const m = med[papel][`${tema}-${largura}`], esp = ESPERADO[tema];
    const conf = (rot, obt, esperado) => { if (String(obt).toUpperCase() !== esperado.toUpperCase()) falhar(`${papel} ${tema} ${largura}px ${rot}: obtido ${obt}, esperado ${esperado}`); };
    conf('--nx-brand', m.marca.marca, esp.marca);
    conf('fundo do ativo', m.ativo.fundo, esp.profunda);
    conf('texto do ativo', m.ativo.corTexto, '#FFFFFF');
    conf('ícone em hover', m.hover.corIcone, esp.marca);
    // contraste (mínimo 4,5:1)
    const fundoBarra = m.barra.backgroundColor;
    const cR = contraste(m.repouso.corTexto, fundoBarra), cA = contraste(m.ativo.corTexto, m.ativo.fundo);
    m.contraste = { repouso: +cR.toFixed(2), ativo: +cA.toFixed(2) };
    if (cR < 4.5) falhar(`${papel} ${tema} ${largura}px contraste do link em repouso ${cR.toFixed(2)} < 4,5`);
    if (cA < 4.5) falhar(`${papel} ${tema} ${largura}px contraste do item ativo ${cA.toFixed(2)} < 4,5`);
  }
}
// ── Varredura das telas do Diretor ──────────────────────────────────────────
console.log('\n=== Telas do diretor ===');
const telas = [];
await entrar('diretor');
const MEDIR_TELA = `(() => {
  const cor = ${FN_COR};
  const main = document.querySelector('.main-content');
  const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const titulo = [...document.querySelectorAll('header.top-header h2, main h1, main h2')].find((e) => vis(e) && e.textContent.trim());
  const cartao0 = [...document.querySelectorAll('.main-content .card, .main-content table, .main-content [class*="card"], .main-content [class*="tabela"], .main-content [class*="panel"]')].find((e) => e.getBoundingClientRect().height > 0);
  const caixa = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.height > 40 && r.width > 100 && !e.closest('header.top-header, .marca-fundo') && (parseFloat(s.borderTopWidth) > 0 || s.boxShadow !== 'none' || cor(s.backgroundColor).startsWith('#')); };
  const cartao = cartao0 || [...document.querySelectorAll('.main-content *')].find(caixa);
  const cc = cartao ? getComputedStyle(cartao) : null;
  return { path: location.pathname, rolagemX: document.documentElement.scrollWidth, janela: window.innerWidth,
    titulo: titulo ? titulo.textContent.trim().slice(0, 40) : null,
    cartaoAltura: cartao ? Math.round(cartao.getBoundingClientRect().height) : 0,
    cartaoClasse: cartao ? (cartao.className.toString().slice(0, 40) || cartao.tagName) : null,
    fundoPagina: main ? cor(getComputedStyle(main).backgroundColor) : null,
    fundoCorpo: cor(getComputedStyle(document.body).backgroundColor),
    fundoCartao: cc ? cor(cc.backgroundColor) : null, bordaCartao: cc ? cor(cc.borderTopColor) : null, raioCartao: cc ? cc.borderRadius : null };
})()`;
for (const tema of TEMAS) for (const largura of LARGURAS) {
  await definirLargura(largura, 900);
  for (const rota of ROTAS) {
    errosConsole = [];
    await navegar(`${base}${rota}`);
    await ate("!!document.querySelector('header.top-header')");
    await esperar(1500);
    await definirTema(tema); await esperar(400);
    const m = await avaliar(MEDIR_TELA);
    const id = `diretor ${tema} ${largura}px ${rota}`;
    if (!m || m.path !== rota) {
      if (SEM_ACESSO.includes(rota)) console.log(`  info: ${id}: rota exclusiva de outro perfil, redirecionada para ${m?.path} (esperado)`);
      else falhar(`${id}: redirecionada para ${m?.path}`);
    }
    else {
      if (m.rolagemX > m.janela) falhar(`${id}: rolagem horizontal (${m.rolagemX} > ${m.janela})`);
      if (!m.titulo) falhar(`${id}: título não visível`);
      if (!m.cartaoAltura) falhar(`${id}: nenhum cartão ou tabela com altura > 0`);
    }
    for (const e of [...new Set(errosConsole)]) falhar(`${id}: ${e}`);
    telas.push({ id, ...m, erros: [...new Set(errosConsole)] });
    await capturar(`diretor-${tema}-${largura}-tela${rota.replace(/\//g, '_')}`);
  }
}
// Fundo da página e cartão: diretor x admin em /admin-dashboard (rota comum).
const comuns = {};
for (const papel of ['diretor', 'admin']) {
  await entrar(papel);
  comuns[papel] = {};
  for (const tema of TEMAS) for (const largura of LARGURAS) {
    await definirLargura(largura, 900);
    await navegar(`${base}/admin-dashboard`);
    await ate("!!document.querySelector('header.top-header')"); await esperar(1500);
    await definirTema(tema); await esperar(400);
    comuns[papel][`${tema}-${largura}`] = await avaliar(MEDIR_TELA);
  }
}
for (const tema of TEMAS) for (const largura of LARGURAS) {
  const d = comuns.diretor[`${tema}-${largura}`], a = comuns.admin[`${tema}-${largura}`];
  for (const c of ['fundoPagina', 'fundoCorpo', 'fundoCartao', 'bordaCartao', 'raioCartao']) {
    if (d?.[c] !== a?.[c]) falhar(`/admin-dashboard ${tema} ${largura}px ${c}: diretor=${d?.[c]} admin=${a?.[c]}`);
  }
}
writeFileSync(join(pastaEvidencias, 'medicoes.json'), JSON.stringify({ med, telas, comuns, falhas }, null, 2));
console.log(`\n${falhas.length === 0 ? 'TUDO OK' : falhas.length + ' FALHA(S)'} | capturas e medicoes.json em ${pastaEvidencias}`);
await encerrar(falhas.length === 0 ? 0 : 1);
