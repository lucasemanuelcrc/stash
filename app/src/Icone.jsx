const TRACOS = {
  casa: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  mente: 'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0M7 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0M21 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0M19 19a2 2 0 1 1-4 0 2 2 0 0 1 4 0M6.500 7.500l3.500 3M17.500 8.500L14.500 11M13.500 14.500l2.500 3',
  cofre: 'M4 13a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM8 10V7a4 4 0 0 1 8 0v3',
  financas: 'M5 20v-8M12 20V4M19 20v-5',
  mic: 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM6 11a6 6 0 0 0 12 0M12 17v4',
  mais: 'M12 5v14M5 12h14',
  perfil: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 8 0 0 1 16 0',
  pasta: 'M4 7a2 2 0 0 1 2-2h3l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z',
  busca: 'M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0M20 20l-4.500-4.500',
}

export default function Icone({ nome }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={TRACOS[nome]} />
    </svg>
  )
}
