// Verificador_Visual (spec nexo-diretor-visual): mede no Chrome real, por CDP, o menu lateral
// do Diretor contra o do Professor e a sobreposição no cabeçalho.
//
// Sem dependências: usa o WebSocket nativo do Node (22+) e o Chrome já instalado.
// Pré-requisito: o front buildado e a API no ar atrás de UMA mesma origem, por exemplo
//   node <servidor-estatico-com-proxy>.js nexo/dist/nexo 4310 http://localhost:8081
// A autenticação é a real: o script entra pelo formulário de login com os usuários do seed.
//
// Uso: node scripts/verificar-diretor-visual.mjs [url-base=http://127.0.0.1:4310]
// Ambiente: NEXO_SENHA (padrão 123456), NEXO_EVIDENCIAS (pasta das capturas).
// Saída: 0 tudo certo | 1 há falhas de medição | 2 Chrome ausente | 3 página sem cabeçalho em 15 s.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const base = (process.argv[2] ?? 'http://127.0.0.1:4310').replace(/\/$/, '');
const senha = process.env.NEXO_SENHA ?? '123456';
const pastaEvidencias = process.env.NEXO_EVIDENCIAS ?? 'C:\\Users\\olafe\\Documents\\nexo-31-evidencias';
const PAPEIS = ['diretor', 'professor'];
const TEMAS = ['claro', 'escuro'];
const LARGURAS = [900, 1000, 1100, 1200];
// Valores esperados da marca (Requirements 1.5 e 1.6).
const ESPERADO = {
  claro: { marca: '#6D28D9', profunda: '#5B21B6' },
  escuro: { marca: '#A78BFA', profunda: '#7C3AED' },
};
const NOME_LONGO = 'Maria Aparecida de Albuquerque e Vasconcelos Figueiredo';
const CARGO_LONGO = 'Diretora Pedagógica e Coordenadora Geral de Ensino';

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

const pastaTemp = mkdtempSync(join(tmpdir(), 'nexo-verif-'));
const porta = await portaLivre();
const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${porta}`, '--remote-allow-origins=*',
  `--user-data-dir=${pastaTemp}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars=false',
], { stdio: 'ignore' });

let ws;
async function encerrar(codigo) {
  try { ws?.close(); } catch { /* já fechado */ }
  chrome.kill();
  await esperar(800);
  try { rmSync(pastaTemp, { recursive: true, force: true }); } catch { /* o Chrome ainda solta arquivos; é temporário */ }
  process.exit(codigo);
}

// ── Núcleo CDP ──────────────────────────────────────────────────────────────
let seq = 0; const pend = new Map();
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
// O Chrome sem interface não aplica :hover a partir de Input.dispatchMouseEvent numa aba sem
// foco; forçar a pseudo-classe pelo domínio CSS é o caminho estável e mede a mesma regra.
async function forcarHover(sel, ligado) {
  const doc = await cdp('DOM.getDocument', { depth: 0 });
  const no = await cdp('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: sel });
  if (!no.result?.nodeId) return false;
  await cdp('CSS.forcePseudoState', { nodeId: no.result.nodeId, forcedPseudoClasses: ligado ? ['hover'] : [] });
  return true;
}

// Conecta ao Chrome (espera a porta de depuração subir).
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
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
});
await cdp('Page.enable'); await cdp('Runtime.enable'); await cdp('Network.enable'); await cdp('DOM.enable'); await cdp('CSS.enable');
await cdp('Network.setBypassServiceWorker', { bypass: true });

// ── Sessão ──────────────────────────────────────────────────────────────────
async function entrar(login) {
  await cdp('Network.clearBrowserCookies');
  await navegar(`${base}/login`);
  await ate("!!document.querySelector('#username')");
  await avaliar('localStorage.clear(); sessionStorage.clear()');
  await navegar(`${base}/login`);
  await ate("!!document.querySelector('#username')");
  for (const [sel, txt] of [['#username', login], ['#password', senha]]) {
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
  await esperar(600);
}
const definirTema = (tema) => avaliar(`document.documentElement.setAttribute('data-theme', '${tema === 'escuro' ? 'dark' : 'light'}'); true`);

// ── Medição do menu ─────────────────────────────────────────────────────────
// Normaliza qualquer cor CSS (inclusive color-mix) para rgba via canvas.
const FN_COR = `(c) => { const k = document.createElement('canvas').getContext('2d'); k.clearRect(0,0,1,1); k.fillStyle = c; k.fillRect(0,0,1,1); const d = k.getImageData(0,0,1,1).data; return d[3] === 255 ? '#' + [d[0],d[1],d[2]].map(v => v.toString(16).padStart(2,'0')).join('').toUpperCase() : 'rgba(' + d[0] + ',' + d[1] + ',' + d[2] + ',' + (d[3]/255).toFixed(2) + ')'; }`;
const medirLink = (sel) => avaliar(`(() => {
  const cor = ${FN_COR};
  const a = document.querySelector(${JSON.stringify(sel)});
  if (!a) return null;
  const ic = a.querySelector('.ic, i'), sp = a.querySelector('span'), cs = getComputedStyle(a), ci = getComputedStyle(ic);
  const r = a.getBoundingClientRect();
  return { fundo: cor(cs.backgroundColor), corIcone: cor(ci.color), corTexto: cor(sp ? getComputedStyle(sp).color : cs.color),
           raio: cs.borderRadius, fonte: cs.fontSize, peso: cs.fontWeight, fonteIcone: ci.fontSize,
           sombra: cs.boxShadow, cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
})()`);

async function medirMenu(papel, tema) {
  await definirLargura(1366, 900);
  await avaliar("document.querySelector('.app-layout.menu-aberto') ? true : (document.querySelector('.btn-hamburguer').click(), true)");
  await esperar(500);
  await definirTema(tema);
  await esperar(500);
  const INATIVO = 'li:not(:has(.active)) > .sidebar-link', ATIVO = '.sidebar-link.active';
  const repouso = await medirLink(INATIVO);
  const ativo = await medirLink(ATIVO);
  await capturar(`menu-${papel}-${tema}-repouso`, { x: 0, y: 0, width: 320, height: 520 });
  // Hover num link inativo (o primeiro) e no ativo. A transição é de 0,2 s.
  await forcarHover(INATIVO, true); await esperar(500);
  const hover = await medirLink(INATIVO);
  await capturar(`menu-${papel}-${tema}-hover`, { x: 0, y: 0, width: 320, height: 520 });
  await forcarHover(INATIVO, false);
  await forcarHover(ATIVO, true); await esperar(500);
  const ativoHover = await medirLink(ATIVO);
  await capturar(`menu-${papel}-${tema}-ativo-hover`, { x: 0, y: 0, width: 320, height: 520 });
  await forcarHover(ATIVO, false); await esperar(300);
  const marca = await avaliar(`(() => { const cor = ${FN_COR}; const s = getComputedStyle(document.documentElement); return { marca: cor(s.getPropertyValue('--nx-brand')), profunda: cor(s.getPropertyValue('--nx-brand-deep')) }; })()`);
  return { repouso, hover, ativo, ativoHover, marca };
}

// ── Medição do cabeçalho ────────────────────────────────────────────────────
const medirCabecalho = () => avaliar(`(() => {
  const ret = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; };
  const visivel = (el) => el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
  const h2 = document.querySelector('header.top-header h2');
  const logo = document.querySelector('header.top-header .logo-header');
  const nome = document.querySelector('header.top-header .user-name');
  const cargo = document.querySelector('header.top-header .user-class');
  const elide = (el) => el ? { scroll: el.scrollWidth, client: el.clientWidth, ellipsis: getComputedStyle(el).textOverflow === 'ellipsis', texto: el.textContent.trim() } : null;
  return {
    aberta: !!document.querySelector('.app-layout.menu-aberto'),
    menu: ret(document.querySelector('header.top-header .btn-hamburguer')),
    titulo: ret(h2), tituloPai: ret(h2?.parentElement),
    logo: visivel(logo) ? ret(logo) : null, logoDisplay: logo ? getComputedStyle(logo).display : 'ausente',
    usuario: ret(document.querySelector('header.top-header app-menu-usuario')),
    nome: elide(nome), cargo: elide(cargo),
    rolagemX: document.documentElement.scrollWidth, janela: window.innerWidth,
  };
})()`);
const cruza = (a, b) => a && b && a.x < b.r - 0.5 && b.x < a.r - 0.5 && a.y < b.b - 0.5 && b.y < a.b - 0.5;

async function medirCabecalhoPapel(papel, variante) {
  const linhas = [];
  if (variante === 'longo') {
    // Texto longo só no DOM, para testar o pior caso sem alterar dados.
    await avaliar(`(() => { const n = document.querySelector('header.top-header .user-name'), c = document.querySelector('header.top-header .user-class'); if (n) n.textContent = ${JSON.stringify(NOME_LONGO)}; if (c) c.textContent = ${JSON.stringify(CARGO_LONGO)}; return true; })()`);
  }
  for (const largura of LARGURAS) {
    for (const barra of ['aberta', 'fechada']) {
      await definirLargura(largura, 800);
      await esperar(300);
      const estaAberta = await avaliar("!!document.querySelector('.app-layout.menu-aberto')");
      if (estaAberta !== (barra === 'aberta')) await avaliar("document.querySelector('.btn-hamburguer').click()");
      await esperar(600);
      const m = await medirCabecalho();
      const id = `${papel}/${variante}/${largura}px/${barra}`;
      const problemas = [];
      if (m.aberta !== (barra === 'aberta')) problemas.push(`barra ficou ${m.aberta ? 'aberta' : 'fechada'}`);
      const pares = [['menu', 'titulo'], ['menu', 'logo'], ['menu', 'usuario'], ['titulo', 'logo'], ['titulo', 'usuario'], ['logo', 'usuario']];
      for (const [a, b] of pares) if (cruza(m[a], m[b])) problemas.push(`interseção ${a} x ${b}`);
      if (m.titulo && m.tituloPai && m.titulo.r > m.tituloPai.r + 0.5) problemas.push(`título cortado (${Math.round(m.titulo.r - m.tituloPai.r)} px para fora da coluna)`);
      if (m.usuario && (m.usuario.r > m.janela + 0.5 || m.usuario.x < 0)) problemas.push('bloco do usuário fora da janela');
      if (m.rolagemX > m.janela) problemas.push(`rolagem horizontal (${m.rolagemX} > ${m.janela})`);
      for (const [rotulo, e] of [['nome', m.nome], ['cargo', m.cargo]]) {
        if (e && e.scroll > e.client && !e.ellipsis) problemas.push(`.user-${rotulo === 'nome' ? 'name' : 'class'} cortado sem reticências`);
      }
      const logoEsperada = !(barra === 'aberta' && largura < 1200);
      if (logoEsperada !== !!m.logo) problemas.push(`logo ${m.logo ? 'visível' : 'oculta'}, esperado ${logoEsperada ? 'visível' : 'oculta'}`);
      linhas.push({ id, logo: m.logo ? 'sim' : 'não', nome: m.nome ? `${m.nome.client}/${m.nome.scroll}` : '-', cargo: m.cargo ? `${m.cargo.client}/${m.cargo.scroll}` : '-', usuarioR: Math.round(m.usuario?.r ?? 0), tituloR: Math.round(m.titulo?.r ?? 0), ok: problemas.length === 0 });
      problemas.forEach((p) => falhar(`${id}: ${p}`));
      if (variante === 'longo') await capturar(`cabecalho-${papel}-${largura}-${barra}`, { x: 0, y: 0, width: largura, height: 120 });
    }
  }
  return linhas;
}

// ── Execução ────────────────────────────────────────────────────────────────
const menus = {};
const cabecalhos = {};
for (const papel of PAPEIS) {
  console.log(`\n=== ${papel} ===`);
  await entrar(papel);
  menus[papel] = {};
  for (const tema of TEMAS) {
    menus[papel][tema] = await medirMenu(papel, tema);
    console.log(`menu ${papel} ${tema}:`, JSON.stringify({ ...menus[papel][tema], marca: menus[papel][tema].marca }, (k, v) => (k === 'cx' || k === 'cy' ? undefined : v)));
  }
  await definirTema('claro');
  cabecalhos[papel] = [];
  await definirLargura(1366, 900);
  await avaliar("document.querySelector('.app-layout.menu-aberto') ? true : (document.querySelector('.btn-hamburguer').click(), true)");
  for (const variante of ['normal', 'longo']) {
    // O texto "longo" altera o DOM; recarregar devolve o texto real para a variante seguinte.
    if (variante === 'normal') await navegar(`${base}/`);
    await ate("!!document.querySelector('header.top-header .user-name')");
    await esperar(500);
    cabecalhos[papel].push(...(await medirCabecalhoPapel(papel, variante)));
  }
  // Capturas completas (barra aberta e fechada) nas 4 larguras, com os dois temas.
  for (const tema of TEMAS) {
    await definirTema(tema);
    for (const largura of LARGURAS) for (const barra of ['aberta', 'fechada']) {
      await definirLargura(largura, 800); await esperar(200);
      const aberta = await avaliar("!!document.querySelector('.app-layout.menu-aberto')");
      if (aberta !== (barra === 'aberta')) await avaliar("document.querySelector('.btn-hamburguer').click()");
      await esperar(500);
      await capturar(`pagina-${papel}-${tema}-${largura}-${barra}`);
    }
  }
}

// ── Comparações Diretor x Professor ─────────────────────────────────────────
console.log('\n=== Comparação de menu (diretor x professor) ===');
// Repouso: só formato. A cor do ícone e do texto em repouso vem de --text-muted/--text-main, que o
// $nx-escopo de nexo-tokens.scss redefine fora do Diretor; a spec mantém esse escopo (Req. 3.1).
const CAMPOS = { repouso: ['raio', 'fonte', 'peso', 'fonteIcone'], hover: ['fundo', 'corIcone', 'raio', 'fonte', 'fonteIcone'], ativo: ['fundo', 'corIcone', 'corTexto', 'raio', 'fonte', 'fonteIcone', 'sombra'], ativoHover: ['fundo', 'corIcone', 'corTexto'] };
for (const tema of TEMAS) {
  const d = menus.diretor[tema], p = menus.professor[tema];
  for (const [estado, campos] of Object.entries(CAMPOS)) {
    for (const c of campos) {
      const igual = d[estado]?.[c] === p[estado]?.[c];
      console.log(`${igual ? 'ok   ' : 'FALHA'} ${tema} ${estado}.${c}: diretor=${d[estado]?.[c]} professor=${p[estado]?.[c]}`);
      if (!igual) falhar(`menu ${tema} ${estado}.${c} diverge: diretor=${d[estado]?.[c]} professor=${p[estado]?.[c]}`);
    }
  }
  for (const papel of PAPEIS) {
    const m = menus[papel][tema];
    const esp = ESPERADO[tema];
    const conferir = (rotulo, obtido, esperado) => { if (String(obtido).toUpperCase() !== esperado.toUpperCase()) falhar(`${papel} ${tema} ${rotulo}: obtido ${obtido}, esperado ${esperado}`); };
    conferir('--nx-brand', m.marca.marca, esp.marca);
    conferir('--nx-brand-deep', m.marca.profunda, esp.profunda);
    conferir('ícone em hover', m.hover.corIcone, esp.marca);
    conferir('fundo do ativo', m.ativo.fundo, esp.profunda);
    conferir('ícone do ativo', m.ativo.corIcone, '#FFFFFF');
    conferir('texto do ativo', m.ativo.corTexto, '#FFFFFF');
    conferir('raio', m.repouso.raio, '14px');
    conferir('fonte', m.repouso.fonte, '17px');
    conferir('ícone (tamanho)', m.repouso.fonteIcone, '22px');
  }
}

console.log('\n=== Cabeçalho ===');
for (const papel of PAPEIS) {
  console.log(`-- ${papel} (nome/cargo: clientWidth/scrollWidth)`);
  for (const l of cabecalhos[papel]) console.log(`${l.ok ? 'ok   ' : 'FALHA'} ${l.id} logo=${l.logo} nome=${l.nome} cargo=${l.cargo} usuario.r=${l.usuarioR} titulo.r=${l.tituloR}`);
}

writeFileSync(join(pastaEvidencias, 'medicoes.json'), JSON.stringify({ menus, cabecalhos, falhas }, null, 2));
console.log(`\n${falhas.length === 0 ? 'TUDO OK' : falhas.length + ' FALHA(S)'} | capturas e medicoes.json em ${pastaEvidencias}`);
await encerrar(falhas.length === 0 ? 0 : 1);
