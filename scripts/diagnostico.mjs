// Diagnóstico: por que uma PA entrou (ou não) na planilha de cada dia. Mostra a linha do tempo da PA em todos os
// lotes, ou o retrato de um dia inteiro. Só lê arquivos: não abre o eLaw.
//   node scripts/diagnostico.mjs --pa 123456                          (exemplo)
//   node scripts/diagnostico.mjs --processo 0000000-00.0000.0.00.0000 (exemplo)
//   node scripts/diagnostico.mjs --pasta 0000/2026--00                (exemplo: o sequencial que a equipe usa)
//   node scripts/diagnostico.mjs --dia 2026-11-27
//   opção: --base <pasta dos lotes> (padrão ~/Projetos Claude/Análise de Condenações)
//
// Fontes, em cada lote (dia):
//   1. o registro de diagnóstico (<base>/_log/pas.jsonl e <lote>/_log/), gravado a partir de 02/12/2026;
//   2. nos lotes anteriores ao registro: o relatório "PAs em Análise de Recurso" guardado em Planilhas/ e o
//      controle.json do lote (selecionada, sem linha no Análise de Condenações, descartada, falha);
//   3. o controle de carga (_historico.json): em que dia a PA saiu numa planilha.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { argumentos, dataISO } from './lib/lote.mjs';
import { lerEventos } from './lib/log.mjs';
import { lerHistorico } from './lib/historico.mjs';

const a = argumentos();
if (!a.pa && !a.processo && !a.pasta && !a.dia) {
  console.log('uso: node scripts/diagnostico.mjs --pa <id da PA> | --processo <número> | --pasta <sequencial> | --dia <AAAA-MM-DD> [--base <pasta>]');
  process.exit(1);
}
const base = path.resolve(a.base || path.join(os.homedir(), 'Projetos Claude', 'Análise de Condenações'));
const soDigitos = (s) => String(s ?? '').replace(/\D/g, '');
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
const br = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(String(iso || '')) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}${iso.length > 10 ? ` ${iso.slice(11, 16)}` : ''}` : String(iso || ''));
const hora = (quando) => String(quando || '').slice(11, 16);

const lotes = fs.readdirSync(base).filter((n) => /^\d{4}-\d{2}-\d{2}$/.test(n) && fs.existsSync(path.join(base, n, 'controle.json'))).sort();
const eventos = lerEventos(base);
const hist = lerHistorico(base);
const alvoPa = a.pa ? String(a.pa) : null;
const alvoProc = a.processo ? soDigitos(a.processo) : null;
// pasta (sequencial, "NPC" no eLaw): compara sem espaços nem tabulações, que às vezes vêm coladas no valor
const normPasta = (s) => String(s ?? '').replace(/\s+/g, '').toUpperCase();
const alvoPasta = a.pasta ? normPasta(a.pasta) : null;
const casa = (x) => (alvoPa && String(x.paId ?? '') === alvoPa) || (alvoProc && soDigitos(x.processo) === alvoProc)
  || (alvoPasta && [x.pasta, x.pastas, x.npc].some((p) => p && normPasta(p) === alvoPasta));

// relatório "PAs em Análise de Recurso" guardado no lote (fonte dos lotes sem registro)
const valor = (c) => (c && typeof c === 'object' && !(c instanceof Date) ? (c.text ?? c.result ?? (c.richText ? c.richText.map((r) => r.text).join('') : '')) : c);
const dataHora = (v) => (v instanceof Date && !Number.isNaN(v.getTime()) ? v.toISOString().slice(0, 16).replace('T', ' ') : String(v ?? '').trim());
async function lerRecurso(dirLote) {
  const pasta = path.join(dirLote, 'Planilhas');
  const arq = fs.existsSync(pasta) && fs.readdirSync(pasta).find((f) => /^PAs em An[aá]lise de Recurso/i.test(f) && f.endsWith('.xlsx'));
  if (!arq) return null;
  const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(path.join(pasta, arq));
  const ws = wb.worksheets[0]; let cab = null; const linhas = [];
  ws.eachRow((row) => {
    const v = row.values.slice(1).map(valor);
    if (!cab) { const nv = v.map(norm); if (nv.includes('ID DA PA')) cab = nv; return; }
    const g = (n) => v[cab.indexOf(n)];
    const paId = String(g('ID DA PA') ?? '').trim();
    if (paId) linhas.push({ paId, processo: String(g('NUMERO DO PROCESSO') ?? '').trim(), npc: String(g('NPC') ?? '').trim(), celula: String(g('CELULA') ?? '').trim(), status: String(g('STATUS PA') ?? '').trim(), resultado: String(g('RESULTADO DA PA') ?? '').trim(), cadastro: dataHora(g('DATA DE CADASTRO')), atualizacao: dataHora(g('DATA DE ATUALIZACAO')) });
  });
  return linhas;
}
// IDs de PA achados pela pasta ou pelo processo, para achar a PA também no controle de carga (que não guarda a pasta)
const idsVistos = new Set();
const lerControle = (dirLote) => JSON.parse(fs.readFileSync(path.join(dirLote, 'controle.json'), 'utf8'));
const temRegistro = (dirLote) => fs.existsSync(path.join(dirLote, '_log')) && fs.readdirSync(path.join(dirLote, '_log')).some((d) => d.endsWith(' exportar'));
const horaExportar = (dirLote) => (fs.existsSync(path.join(dirLote, '_log')) ? fs.readdirSync(path.join(dirLote, '_log')).filter((d) => d.endsWith(' exportar')).map((d) => d.slice(11, 16).replace('-', ':')) : []);

// linha de texto para um evento do registro
function textoEvento(e) {
  const partes = [`${hora(e.quando)} ${e.etapa}`, `${e.decisao}${e.motivo ? ` — ${e.motivo}` : ''}`];
  const extra = [];
  if (e.status) extra.push(`status ${e.status}`);
  if (e.resultado) extra.push(`resultado ${e.resultado}`);
  if (e.cadastro) extra.push(`cadastro ${br(e.cadastro)}`);
  if (e.atualizacao) extra.push(`última atualização ${br(e.atualizacao)}`);
  if (e.entrouNaEtapa) extra.push(`entrou em Análise de Recurso em ${e.entrouNaEtapa}`);
  if (e.dataPublicacaoPA) extra.push(`publicação ${br(e.dataPublicacaoPA)}`);
  if (e.linhasAC?.length) extra.push(`linhas do Análise de Condenações: ${e.linhasAC.map((l) => `publicação ${br(l.dataPublicacao)}`).join(', ')}`);
  return `${partes.join(' · ')}${extra.length ? `\n      ${extra.join(' · ')}` : ''}`;
}

// o que se sabe de uma PA (ou processo) num lote sem registro: relatório guardado + controle
async function reconstruir(nome) {
  const dir = path.join(base, nome);
  const ctl = lerControle(dir);
  const rec = await lerRecurso(dir);
  const out = [];
  const naEtapa = rec ? rec.filter(casa) : [];
  for (const r of naEtapa) idsVistos.add(String(r.paId));
  if (rec && !naEtapa.length) out.push('não estava no relatório de Análise de Recurso desse dia');
  for (const r of naEtapa) out.push(`no relatório de Análise de Recurso: status ${r.status || '?'} · resultado ${r.resultado || '(vazio)'} · cadastro ${br(r.cadastro)} · última atualização ${br(r.atualizacao)}`);
  const ant = (ctl.origem?.recurso?.anteriores || []).find(casa);
  if (ant) out.push(`fora: já tinha saído na planilha de ${ant.enviadaEm} (controle de carga)`);
  if ((ctl.semLinha || []).some(casa)) out.push(`fora: sem linha no Análise de Condenações (preenchimento de ${ctl.periodo?.de} a ${ctl.periodo?.ate}); volta na próxima execução`);
  for (const l of ctl.linhas.filter(casa)) if (l.paId) idsVistos.add(String(l.paId));
  for (const l of ctl.linhas.filter(casa)) out.push(`linha ${l.n}: ${l.situacao}${l.motivo ? ` — ${l.motivo}` : ''}${l.dataPublicacao ? ` · publicação na linha ${br(l.dataPublicacao)}` : ''}${l.pa?.dataPublicacao ? ` · publicação na PA ${br(l.pa.dataPublicacao)}` : ''}`);
  if (naEtapa.length && !ant && !(ctl.semLinha || []).some(casa) && !ctl.linhas.some(casa)) {
    const r = naEtapa[0];
    out.push(norm(r.resultado) !== 'SENTENCA' ? `fora: resultado "${r.resultado || 'vazio'}" (o robô só pega sentença)` : 'fora do lote (motivo não registrado nesse dia)');
  }
  if (!rec) out.push('(o relatório de Análise de Recurso desse dia não está guardado)');
  return out;
}

if (a.dia) {
  // ---- retrato de um dia
  const nome = String(a.dia);
  if (!lotes.includes(nome)) { console.log(`Não há lote de ${nome} em ${base}.`); process.exit(1); }
  const dir = path.join(base, nome);
  console.log(`Lote ${nome}${temRegistro(dir) ? ` · execuções do exportar às ${horaExportar(dir).join(', ')}` : ' · sem registro de diagnóstico (reconstruído do relatório e do controle)'}`);
  const evs = eventos.filter((e) => e.lote === nome);
  if (evs.length) {
    const porPa = new Map();
    for (const e of evs) (porPa.get(e.paId || e.processo) || porPa.set(e.paId || e.processo, []).get(e.paId || e.processo)).push(e);
    for (const [id, lista] of porPa) {
      const ult = lista[lista.length - 1];
      console.log(`- PA ${id} · ${ult.processo || ''} · ${ult.celula || ''}: ${ult.etapa} ${ult.decisao}${ult.motivo ? ` — ${ult.motivo}` : ''}`);
    }
  } else {
    const ctl = lerControle(dir);
    const rec = (await lerRecurso(dir)) || [];
    for (const r of rec) {
      const linhas = ctl.linhas.filter((l) => String(l.paId) === r.paId);
      let s;
      if ((ctl.origem?.recurso?.anteriores || []).some((x) => String(x.paId) === r.paId)) s = 'fora: já tinha saído numa planilha';
      else if ((ctl.semLinha || []).some((x) => String(x.paId) === r.paId)) s = 'fora: sem linha no Análise de Condenações';
      else if (linhas.length) s = linhas.map((l) => `linha ${l.n} ${l.situacao}${l.motivo ? ` (${l.motivo})` : ''}`).join('; ');
      else s = norm(r.resultado) !== 'SENTENCA' ? `fora: resultado "${r.resultado || 'vazio'}"` : 'fora do lote';
      console.log(`- PA ${r.paId} · ${r.processo} · ${r.celula} · ${r.status} · atualização ${br(r.atualizacao)}: ${s}`);
    }
  }
  process.exit(0);
}

// ---- linha do tempo de uma PA ou processo
console.log(`Linha do tempo de ${alvoPa ? `PA ${alvoPa}` : alvoProc ? `processo ${a.processo}` : `pasta ${a.pasta}`} (${lotes.length} lote(s) em ${base})`);
let achou = false;
for (const nome of lotes) {
  const dir = path.join(base, nome);
  const evs = eventos.filter((e) => e.lote === nome && casa(e));
  if (temRegistro(dir)) {
    console.log(`\n${br(nome).slice(0, 5)} · lote ${nome} (registro; exportar às ${horaExportar(dir).join(', ')})`);
    if (evs.length) { achou = true; for (const e of evs) { if (e.paId) idsVistos.add(String(e.paId)); console.log(`  ${textoEvento(e)}`); } } else console.log('  não estava no relatório de Análise de Recurso dessa execução');
  } else {
    const linhas = await reconstruir(nome);
    if (linhas.some((t) => !t.startsWith('não estava'))) achou = true;
    console.log(`\n${br(nome).slice(0, 5)} · lote ${nome} (sem registro do exportar: reconstruído do relatório e do controle)`);
    for (const t of linhas) console.log(`  ${t}`);
    // etapas que rodaram depois de o registro existir (ex.: a planilha regerada) aparecem mesmo assim
    for (const e of evs) { achou = true; if (e.paId) idsVistos.add(String(e.paId)); console.log(`  ${textoEvento(e)}`); }
  }
}
const naCarga = Object.values(hist.pas || {}).filter((p) => casa(p) || idsVistos.has(String(p.paId)));
console.log('');
if (naCarga.length) for (const p of naCarga) console.log(`Controle de carga: a PA ${p.paId} saiu na planilha de ${p.data} (lote ${p.lote}, ${p.celula || 'célula não registrada'}).`);
else console.log('Controle de carga: nunca saiu numa planilha.');
if (!achou) console.log('Nenhum lote registra essa PA/processo.');
