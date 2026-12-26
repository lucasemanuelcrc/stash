import { useState } from 'react'
import Janela from './Janela.jsx'
import { aPagar, hoje, textoValidade } from './contas.js'
import { daSemana } from './entender.js'
import { dinheiro, diaMes } from './Financas.jsx'
import { Resposta } from './Sei.jsx'

const SEMANA = 7 * 864e5
const dia = (t, op) => new Date(t).toLocaleDateString('pt-BR', op)

function Cartao({ rotulo, titulo, detalhe, children, repetido }) {
  return (
    <article className={'cartao' + (repetido ? ' repetido' : '')}>
      <small>{rotulo}</small>
      {titulo && <h2>{titulo}</h2>}
      {detalhe && <p>{detalhe}</p>}
      {children}
    </article>
  )
}

export default function Hoje({ validades = [], nome, financas, oculto, ativos, assuntos, pergunta, responder, concluirData, semSenha, agenda, ir, abrirBarra, verNaMente }) {
  const hora = new Date().getHours()
  const semana = daSemana(ativos)
  const inicioDoDia = new Date().setHours(0, 0, 0, 0)
  const [verTudo, setVerTudo] = useState(false)
  // datas do Stash e do Google na mesma lista, por dia
  const google = (agenda.itens ?? []).map(g => ({ ...g, texto: g.titulo, google: true }))
  const porDia = (a, b) => a.prazo - b.prazo
  const daAgenda = google.filter(g => g.prazo >= inicioDoDia && g.prazo < inicioDoDia + SEMANA)
  const nestaSemana = [...semana, ...daAgenda].sort(porDia)
  const todas = [...ativos.filter(i => i.prazo), ...google].sort(porDia)
  // semana livre: mostra a próxima data que houver
  const datas = nestaSemana.length ? nestaSemana : todas.filter(i => i.prazo >= inicioDoDia).slice(0, 1)
  const linha = i => (
    <li key={(i.google ? 'g' : '') + i.id} className={(i.fim ?? i.prazo) < inicioDoDia ? 'atrasado' : undefined}>
      <span>{quandoCurto(i)}</span>
      {i.google
        ? <><a className="nome" href={i.link} target="_blank" rel="noreferrer" title="Abrir no Google"><span>{i.hora ? new Date(i.prazo).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + ' · ' : ''}{i.texto}</span></a><button className="leve" onClick={() => agenda.ocultar(i)} aria-label={`Ocultar: ${i.texto}`}>Ocultar</button></>
        : <><button className="nome" onClick={() => verNaMente(i.id)}><span>{i.texto}</span></button><button className="leve" onClick={() => concluirData(i)} aria-label={`Feito: ${i.texto}`}>Feito</button></>}
    </li>
  )
  // fora desta semana, o mês ajuda mais que o dia da semana
  const quandoCurto = i => dia(i.prazo, Math.abs(i.prazo - Date.now()) < SEMANA ? { weekday: 'short', day: 'numeric' } : { day: '2-digit', month: '2-digit' }).replace('.', '') + (i.fim ? `–${new Date(i.fim).getDate()}` : '')
  const esquecido = ativos.filter(i => Date.now() - i.criado > SEMANA).sort((a, b) => a.criado - b.criado)[0]
  // o aviso mais urgente; contas já aparecem no cartão de fatura
  const documento = validades.filter(v => textoValidade(v.ate).alerta).sort((a, b) => a.ate - b.ate)[0]
  const aviso = documento ? { nome: 'Cofre', texto: `${textoValidade(documento.ate).texto}: ${documento.texto.replace('Validade: ', '')}`, tela: 'cofre' } : assuntos.filter(a => a.id !== 'contas').flatMap(a => a.linhas.filter(l => l.alerta).map(l => ({ nome: a.nome, texto: l.texto })))[0]
  const ativosAssuntos = assuntos.filter(a => a.ativo).length

  // atrasada ou vencendo em até 7 dias
  const fatura = financas && aPagar(financas).find(i => i.status !== 'future' && (Date.parse(i.effective_due_on) - Date.parse(hoje())) / 864e5 <= 7)

  return (
    <main className="hoje">
      <div>
        <span className="apagado">{dia(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        <h1>{hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'}{nome && `, ${nome}`}.<br /><em>Que bom te ver.</em></h1>

        <div className="cartoes">
          {datas.length || agenda.ligada ? (
            <Cartao rotulo={nestaSemana.length ? `ESTA SEMANA · ${nestaSemana.length}` : 'PRÓXIMA DATA'} titulo={datas.length ? null : 'Nada marcado'}>
              <ul className="datas">{datas.slice(0, 3).map(linha)}</ul>
              <div className="linha">
                {todas.length > Math.min(datas.length, 3) && <button className="leve" onClick={() => setVerTudo(true)}>Ver tudo · {todas.length}</button>}
                {agenda.ligada && !agenda.itens && <button className="leve" onClick={agenda.conectar}>Atualizar agenda</button>}
              </div>
              {agenda.aviso && <p role="status">{agenda.aviso}</p>}
            </Cartao>
          ) : (
            <Cartao rotulo="DATAS" titulo="Nada marcado" detalhe="Escreva “sexta” ou “dia 10” ao guardar." />
          )}

          {pergunta && !documento ? (
            <Cartao rotulo={`UMA PERGUNTA · ${pergunta.assunto.nome.toUpperCase()}`} titulo={pergunta.campo.pergunta} detalhe={pergunta.assunto.v(pergunta.campo.id) !== null ? `Último: ${pergunta.assunto.v(pergunta.campo.id).toLocaleString('pt-BR')}` : null}>
              <Resposta key={pergunta.assunto.id + pergunta.campo.id} campo={pergunta.campo} rotulo={pergunta.campo.pergunta} salvar={valor => responder(pergunta.assunto, pergunta.campo, { valor })} />
              <div className="linha">
                <button className="leve" onClick={() => responder(pergunta.assunto, pergunta.campo, { valor: pergunta.assunto.v(pergunta.campo.id), adiado: Date.now() + 3 * 864e5 })}>Agora não</button>
                <button className="leve" onClick={() => responder(pergunta.assunto, pergunta.campo, { nao: true })}>Não tenho isso</button>
              </div>
            </Cartao>
          ) : (
            <Cartao rotulo={aviso ? `AVISO · ${aviso.nome.toUpperCase()}` : 'O QUE SEI DE VOCÊ'} titulo={aviso ? aviso.texto : ativosAssuntos ? `${ativosAssuntos} assunto(s) acompanhado(s)` : 'Ainda nada'}>
              <button className="leve" onClick={() => ir(aviso?.tela ?? 'sei')}>{aviso?.tela ? 'Ir ao cofre' : 'Ver o que sei'}</button>
            </Cartao>
          )}

          {esquecido ? (
            <Cartao rotulo="ESQUECIDO" titulo={esquecido.texto} detalhe={`Guardado em ${dia(esquecido.criado, { day: 'numeric', month: 'long' })}`}>
              <button className="leve" onClick={() => verNaMente(esquecido.id)}>Rever</button>
            </Cartao>
          ) : (
            <Cartao rotulo="ESQUECIDO" titulo="Nada esquecido" detalhe="O que ficar parado por uma semana volta aqui." />
          )}

          {fatura ? (
            <Cartao rotulo={fatura.status === 'overdue' ? 'FATURA ATRASADA' : 'FATURA'} titulo={dinheiro(fatura.remaining_cents, oculto)} detalhe={`${fatura.cartao} · vence ${diaMes(fatura.effective_due_on)}`}>
              <button className="leve" onClick={() => ir('financas')}>Ver finanças</button>
            </Cartao>
          ) : (
            <Cartao repetido rotulo="COFRE" titulo={semSenha ? 'Sem senha' : 'Fechado'} detalhe="Fotos e documentos">
              <button className="leve" onClick={() => ir('cofre')}>Ir ao cofre</button>
            </Cartao>
          )}
        </div>
      </div>

      {verTudo && (
        <Janela titulo="Suas datas" fechar={() => setVerTudo(false)}>
          <ul className="datas">{todas.map(linha)}</ul>
        </Janela>
      )}

      <button className="portal" onClick={() => ir('mente')}>
        <i /><i />
        <span>entrar na<br />sua mente</span>
      </button>
    </main>
  )
}
