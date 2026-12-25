// cores que uma área pode ter na Mente, todas da família lavanda e rosa do Stash
export const CORES_AREA = [['#c9d4ff', 'Lavanda'], ['#ffc7ec', 'Rosa'], ['#e4d4ff', 'Lilás'], ['#f4f5f7', 'Branco'], ['#a9b8ff', 'Azul-lavanda'], ['#ff9fd6', 'Rosa forte']]

// sem escolha (ou com um valor que não é da lista), segue o rodízio das quatro primeiras
export const corDaArea = (area, k, minhas) => CORES_AREA.some(([c]) => c === minhas?.[area]) ? minhas[area] : CORES_AREA[k % 4][0]
