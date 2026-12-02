// Registro de diagnóstico do robô (pedido em 02/12/2026, depois de PAs que apareceram um dia depois do esperado).
// Nada aqui é apagado nem sobrescrito:
//   <base>/_log/pas.jsonl ......................... uma linha por PA em cada etapa de cada execução, de todos os
//                                                    dias: o que o eLaw mostrou e por que a PA entrou ou ficou fora
//   <lote>/_log/<AAAA-MM-DD HH-MM-SS> <etapa>/ ..... cópia de cada arquivo baixado nessa execução (relatórios,
//                                                    página da PA, planilhas geradas) e resumo.json da execução
// Ler com: node scripts/diagnostico.mjs --pa <id> | --processo <número> | --dia <AAAA-MM-DD>
import fs from 'node:fs';
import path from 'node:path';
import { nomeSeguro } from './lote.mjs';

// data e hora de Brasília, legível: 2026-12-02 09:15:03
export const agoraBR = () => new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' });

export const arquivoPas = (base) => path.join(base, '_log', 'pas.jsonl');

export function abrirExecucao({ base, lote, etapa }) {
  const id = `${agoraBR().replace(/:/g, '-')} ${etapa}`;
  const dir = path.join(lote, '_log', id);
  fs.mkdirSync(dir, { recursive: true });
  const arqPas = arquivoPas(base);
  fs.mkdirSync(path.dirname(arqPas), { recursive: true });
  const nomeLote = path.basename(lote);
  return {
    id, dir,
    // guarda um conteúdo baixado (Buffer ou texto) com o nome dado
    guardar(nome, conteudo) {
      const p = path.join(dir, nomeSeguro(nome));
      fs.writeFileSync(p, conteudo);
      return p;
    },
    // copia um arquivo já gravado (relatório exportado, planilha gerada)
    copiar(origem, nome = path.basename(origem)) {
      if (!origem || !fs.existsSync(origem)) return null;
      const p = path.join(dir, nomeSeguro(nome));
      fs.copyFileSync(origem, p);
      return p;
    },
    // uma linha por PA: { paId, processo, decisao, motivo, … }
    pa(evento) {
      fs.appendFileSync(arqPas, `${JSON.stringify({ quando: agoraBR(), lote: nomeLote, execucao: id, etapa, ...evento })}\n`);
    },
    resumo(obj) {
      fs.writeFileSync(path.join(dir, 'resumo.json'), JSON.stringify({ quando: agoraBR(), etapa, ...obj }, null, 1));
    },
  };
}

export function lerEventos(base) {
  const arq = arquivoPas(base);
  if (!fs.existsSync(arq)) return [];
  return fs.readFileSync(arq, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}
