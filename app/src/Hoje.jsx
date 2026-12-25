import { aPagar, hoje } from './contas.js'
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

export default function Hoje({ nome, financas, oculto, ativos, assuntos, pergunta, responder, concluirData, semSenha, ir, abrirBarra, verNaMente }) {
  const hora = new Date().getHours()
  const semana = daSemana(ativos)
  // semana livre: mostra a próxima data que houver
  const datas = semana.length ? semana : ativos.filter(i => i.prazo).sort((a, b) => a.prazo - b.prazo).slice(0, 1)
  const inicioDoDia = new Date().setHours(0, 0, 0, 0)
  const quandoCurto = i => dia(i.prazo, { weekday: 'short', day: 'numeric' }).replace('.', '') + (i.fim ? `–${new Date(i.fim).getDate()}` : '')
  const esquecido = ativos.filter(i => Date.now() - i.criado > SEMANA).sort((a, b) => a.criado - b.criado)[0]
  // o aviso mais urgente; contas já aparecem no cartão de fatura
  const aviso = assuntos.filter(a => a.id !== 'contas').flatMap(a => a.linhas.filter(l => l.alerta).map(l => ({ nome: a.nome, texto: l.texto })))[0]
  const ativosAssuntos = assuntos.filter(a => a.ativo).length

  // atrasada ou vencendo em até 7 dias
  const fatura = financas && aPagar(financas).find(i => i.status !== 'future' && (Date.parse(i.effective_due_on) - Date.parse(hoje())) / 864e5 <= 7)

  return (
    <main className="hoje">
      <div>
        <span className="apagado">{dia(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        <h1>{hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'}{nome && `, ${nome}`}.<br /><em>Que bom te ver.</em></h1>

        <div className="cartoes">
          {datas.length ? (
            <Cartao rotulo={semana.length ? `ESTA SEMANA · ${semana.length}` : 'PRÓXIMA DATA'}>
              <ul className="datas">
                {datas.slice(0, 3).map(i => (
                  <li key={i.id} className={(i.fim ?? i.prazo) < inicioDoDia ? 'atrasado' : undefined}>
                    <span>{quandoCurto(i)}</span>
                    <button className="nome" onClick={() => verNaMente(i.id)}><span>{i.texto}</span></button>
                    <button className="leve" onClick={() => concluirData(i)} aria-label={`Feito: ${i.texto}`}>Feito</button>
                  </li>
                ))}
              </ul>
              {datas.length > 3 && <p>e mais {datas.length - 3}</p>}
            </Cartao>
          ) : (
            <Cartao rotulo="DATAS" titulo="Nada marcado" detalhe="Escreva “sexta” ou “dia 10” ao guardar." />
          )}

          {pergunta ? (
            <Cartao rotulo={`UMA PERGUNTA · ${pergunta.assunto.nome.toUpperCase()}`} titulo={pergunta.campo.pergunta} detalhe={pergunta.assunto.v(pergunta.campo.id) !== null ? `Último: ${pergunta.assunto.v(pergunta.campo.id).toLocaleString('pt-BR')}` : null}>
              <Resposta key={pergunta.assunto.id + pergunta.campo.id} campo={pergunta.campo} rotulo={pergunta.campo.pergunta} salvar={valor => responder(pergunta.assunto, pergunta.campo, { valor })} />
              <div className="linha">
                <button className="leve" onClick={() => responder(pergunta.assunto, pergunta.campo, { valor: pergunta.assunto.v(pergunta.campo.id), adiado: Date.now() + 3 * 864e5 })}>Agora não</button>
                <button className="leve" onClick={() => responder(pergunta.assunto, pergunta.campo, { nao: true })}>Não tenho isso</button>
              </div>
            </Cartao>
          ) : (
            <Cartao rotulo={aviso ? `AVISO · ${aviso.nome.toUpperCase()}` : 'O QUE SEI DE VOCÊ'} titulo={aviso ? aviso.texto : ativosAssuntos ? `${ativosAssuntos} assunto(s) acompanhado(s)` : 'Ainda nada'}>
              <button className="leve" onClick={() => ir('sei')}>Ver o que sei</button>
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
            <Cartao repetido rotulo="COFRE" titulo={semSenha ? 'Sem senha' : 'Fechado'} detalhe="Comprovantes e documentos">
              <button className="leve" onClick={() => ir('cofre')}>Ir ao cofre</button>
            </Cartao>
          )}
        </div>
      </div>

      <button className="portal" onClick={() => ir('mente')}>
        <i /><i />
        <span>entrar na<br />sua mente</span>
      </button>
    </main>
  )
}
