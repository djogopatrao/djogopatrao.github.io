// Classificação manual dos lançamentos brasileiros (edite à vontade).
//
// O catálogo só diz se um título é "original" ou "modificação". Estas listas
// dividem as modificações em subcategorias. Os nomes são os do campo "titulo"
// de acervo/dados/catalogo.json.
//
// Um título de modificação que não esteja em nenhuma lista conta como
// "adaptação/patch", e o painel avisa no topo, para você classificá-lo aqui.
window.CLASSIFICACAO = {
  traducao: [
    'Resgate de Atlântida', 'La Abadía del Crimen', 'Philips Home Office',
    'Might and Magic II', 'Animal Land', 'Final Zone', 'Jaguar',
  ],
  port: [
    'Space Panic', 'Nemesis Stage 3 (Moai Stage)', 'Pong', 'Astrosmash', 'SimCity',
    'Tartarugas!', 'Karateka', 'MSXDOOM', 'Wolfenstein 3D', 'Super Sprint',
    'Prince of Persia', 'Senhor das Trevas', 'Cube Maze 3D', 'Video Chess', 'NEXAR',
    'New Rally-X', 'Frostbite', 'Invasion to Earth', 'DDLC',
  ],
  restauracao: [
    "Wizard's Lair", 'Rambo II', '007 Living Daylights', 'Alcazar', 'Galaga', 'Merlin',
  ],
  adaptacao: [
    'Adonis', 'Bologna & Milano', 'Engarrafado', 'F1 Spirit Wave', 'Gradius',
    'Graphos_III_Pro', 'IDE CIEL', 'Manual Interativo MSX Turbo Pascal 3.0 + Graph Pack',
    'Muse AI for MSX SCC', 'Nemesis 1 (Gradius)', 'Return of Jelda', 'Road Fighter',
    'Robocop Plus', 'Scramble Formation', 'Star Soldier', 'The Castle', 'Thexder Wave',
    'ULVER', 'VI', 'blueMSX+', 's_mouse',
  ],
  // Novas versões que contam como obra nova (a versão anterior também era original).
  novo: ['Telnet'],
  // Títulos que são o mesmo programa de outro: entram uma vez só.
  juntar: { VCHESS: 'Video Chess' },
};
