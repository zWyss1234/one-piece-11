// Base de personnages partagée par tous les modes de jeu.
// Chaque personnage porte des « tags » : ce sont eux que vérifient les critères des grilles.
// Pour ajouter une image : mets le fichier dans public/images/personnages/ (ex. luffy.webp)
// puis ajoute image: 'images/personnages/luffy.webp'. Une URL complète marche aussi.

export type Tag =
  // Équipages et organisations
  | 'chapeau' | 'roger' | 'barbe-blanche' | 'big-mom' | 'kaido' | 'barbe-noire' | 'roux'
  | 'heart' | 'kid' | 'donquixote' | 'baroque' | 'cp9' | 'marine' | 'revo'
  // Titres
  | 'corsaire' | 'yonko' | 'pire-generation'
  // Origines et peuples
  | 'wano' | 'east-blue' | 'homme-poisson' | 'mink'
  // Fruits du démon
  | 'paramecia' | 'zoan' | 'logia' | 'sans-fruit'
  // Capacités
  | 'epeiste' | 'haki-rois' | 'prime-1md'

export interface Character {
  id: string
  name: string
  aliases?: string[] // autres noms acceptés dans la recherche
  tags: Tag[]
  image?: string
}

export const characters: Character[] = [
  // Équipage du Chapeau de paille
  { id: 'luffy', name: 'Monkey D. Luffy', aliases: ['Luffy', 'Chapeau de paille'], tags: ['chapeau', 'yonko', 'pire-generation', 'zoan', 'haki-rois', 'prime-1md', 'east-blue'] },
  { id: 'zoro', name: 'Roronoa Zoro', aliases: ['Zoro'], tags: ['chapeau', 'pire-generation', 'sans-fruit', 'epeiste', 'haki-rois', 'prime-1md', 'east-blue'] },
  { id: 'nami', name: 'Nami', tags: ['chapeau', 'sans-fruit', 'east-blue'] },
  { id: 'usopp', name: 'Usopp', aliases: ['Sogeking'], tags: ['chapeau', 'sans-fruit', 'east-blue'] },
  { id: 'sanji', name: 'Vinsmoke Sanji', aliases: ['Sanji'], tags: ['chapeau', 'sans-fruit', 'prime-1md'] },
  { id: 'chopper', name: 'Tony Tony Chopper', aliases: ['Chopper'], tags: ['chapeau', 'zoan'] },
  { id: 'robin', name: 'Nico Robin', aliases: ['Robin', 'Miss All Sunday'], tags: ['chapeau', 'baroque', 'paramecia'] },
  { id: 'franky', name: 'Franky', aliases: ['Cutty Flam'], tags: ['chapeau', 'sans-fruit'] },
  { id: 'brook', name: 'Brook', tags: ['chapeau', 'paramecia', 'epeiste'] },
  { id: 'jinbe', name: 'Jinbe', aliases: ['Jimbei'], tags: ['chapeau', 'homme-poisson', 'corsaire', 'big-mom', 'sans-fruit', 'prime-1md'] },

  // Équipage de Roger
  { id: 'roger', name: 'Gol D. Roger', aliases: ['Gold Roger', 'Roger'], tags: ['roger', 'sans-fruit', 'epeiste', 'haki-rois', 'prime-1md'] },
  { id: 'rayleigh', name: 'Silvers Rayleigh', aliases: ['Rayleigh'], tags: ['roger', 'sans-fruit', 'epeiste', 'haki-rois'] },
  { id: 'oden', name: 'Kozuki Oden', aliases: ['Oden'], tags: ['roger', 'barbe-blanche', 'wano', 'sans-fruit', 'epeiste', 'haki-rois'] },
  { id: 'buggy', name: 'Buggy', aliases: ['Baggy', 'Buggy le Clown'], tags: ['roger', 'yonko', 'corsaire', 'paramecia', 'prime-1md'] },

  // Équipage du Roux
  { id: 'shanks', name: 'Shanks', aliases: ['Le Roux'], tags: ['roux', 'roger', 'yonko', 'sans-fruit', 'epeiste', 'haki-rois', 'prime-1md'] },
  { id: 'beckman', name: 'Benn Beckman', aliases: ['Beckman'], tags: ['roux', 'sans-fruit'] },
  { id: 'lucky-roux', name: 'Lucky Roux', tags: ['roux', 'sans-fruit'] },
  { id: 'yasopp', name: 'Yasopp', tags: ['roux', 'sans-fruit', 'east-blue'] },

  // Équipage de Barbe Blanche
  { id: 'whitebeard', name: 'Edward Newgate', aliases: ['Barbe Blanche', 'Whitebeard'], tags: ['barbe-blanche', 'yonko', 'paramecia', 'haki-rois', 'prime-1md'] },
  { id: 'ace', name: 'Portgas D. Ace', aliases: ['Ace'], tags: ['barbe-blanche', 'logia', 'haki-rois'] },
  { id: 'marco', name: 'Marco', aliases: ['Marco le Phénix'], tags: ['barbe-blanche', 'zoan', 'prime-1md'] },
  { id: 'jozu', name: 'Jozu', tags: ['barbe-blanche', 'paramecia'] },
  { id: 'vista', name: 'Vista', tags: ['barbe-blanche', 'sans-fruit', 'epeiste'] },
  { id: 'izo', name: 'Izo', tags: ['barbe-blanche', 'wano', 'sans-fruit'] },

  // Équipage de Barbe Noire
  { id: 'teach', name: 'Marshall D. Teach', aliases: ['Barbe Noire', 'Blackbeard', 'Teach'], tags: ['barbe-noire', 'barbe-blanche', 'yonko', 'corsaire', 'pire-generation', 'logia', 'paramecia', 'prime-1md'] },
  { id: 'shiryu', name: 'Shiryu', tags: ['barbe-noire', 'paramecia', 'epeiste'] },
  { id: 'van-augur', name: 'Van Augur', tags: ['barbe-noire', 'paramecia'] },
  { id: 'burgess', name: 'Jesus Burgess', aliases: ['Burgess'], tags: ['barbe-noire', 'paramecia'] },
  { id: 'doc-q', name: 'Doc Q', tags: ['barbe-noire', 'paramecia'] },
  { id: 'pizarro', name: 'Avalo Pizarro', aliases: ['Pizarro'], tags: ['barbe-noire', 'paramecia'] },
  { id: 'devon', name: 'Catarina Devon', aliases: ['Devon'], tags: ['barbe-noire', 'zoan'] },
  { id: 'aokiji', name: 'Kuzan', aliases: ['Aokiji'], tags: ['barbe-noire', 'marine', 'logia'] },

  // Équipage de Big Mom
  { id: 'big-mom', name: 'Charlotte Linlin', aliases: ['Big Mom'], tags: ['big-mom', 'yonko', 'paramecia', 'haki-rois', 'prime-1md'] },
  { id: 'katakuri', name: 'Charlotte Katakuri', aliases: ['Katakuri'], tags: ['big-mom', 'paramecia', 'haki-rois', 'prime-1md'] },
  { id: 'smoothie', name: 'Charlotte Smoothie', aliases: ['Smoothie'], tags: ['big-mom', 'paramecia'] },
  { id: 'cracker', name: 'Charlotte Cracker', aliases: ['Cracker'], tags: ['big-mom', 'paramecia', 'epeiste'] },
  { id: 'perospero', name: 'Charlotte Perospero', aliases: ['Perospero'], tags: ['big-mom', 'paramecia'] },
  { id: 'pudding', name: 'Charlotte Pudding', aliases: ['Pudding'], tags: ['big-mom', 'paramecia'] },
  { id: 'oven', name: 'Charlotte Oven', aliases: ['Oven'], tags: ['big-mom', 'paramecia'] },
  { id: 'daifuku', name: 'Charlotte Daifuku', aliases: ['Daifuku'], tags: ['big-mom', 'paramecia'] },
  { id: 'pekoms', name: 'Pekoms', tags: ['big-mom', 'mink', 'zoan'] },
  { id: 'bege', name: 'Capone Bege', aliases: ['Bege'], tags: ['big-mom', 'pire-generation', 'paramecia'] },

  // Équipage aux Cent Bêtes (Kaido)
  { id: 'kaido', name: 'Kaido', aliases: ['Kaidou'], tags: ['kaido', 'yonko', 'zoan', 'haki-rois', 'prime-1md'] },
  { id: 'king', name: 'King', aliases: ['Alber'], tags: ['kaido', 'zoan', 'prime-1md'] },
  { id: 'queen', name: 'Queen', tags: ['kaido', 'zoan', 'prime-1md'] },
  { id: 'jack', name: 'Jack', tags: ['kaido', 'zoan', 'prime-1md'] },
  { id: 'yamato', name: 'Yamato', tags: ['kaido', 'wano', 'zoan', 'haki-rois'] },
  { id: 'page-one', name: 'Page One', tags: ['kaido', 'zoan'] },
  { id: 'ulti', name: 'Ulti', tags: ['kaido', 'zoan'] },
  { id: 'whos-who', name: "Who's Who", tags: ['kaido', 'cp9', 'zoan'] },
  { id: 'sasaki', name: 'Sasaki', tags: ['kaido', 'zoan'] },
  { id: 'black-maria', name: 'Black Maria', tags: ['kaido', 'zoan'] },
  { id: 'drake', name: 'X Drake', aliases: ['Drake'], tags: ['kaido', 'marine', 'pire-generation', 'zoan'] },
  { id: 'hawkins', name: 'Basil Hawkins', aliases: ['Hawkins'], tags: ['kaido', 'pire-generation', 'paramecia'] },
  { id: 'apoo', name: 'Scratchmen Apoo', aliases: ['Apoo'], tags: ['kaido', 'pire-generation', 'paramecia'] },

  // Autres de la Pire Génération
  { id: 'law', name: 'Trafalgar D. Water Law', aliases: ['Law', 'Trafalgar Law'], tags: ['heart', 'donquixote', 'pire-generation', 'corsaire', 'paramecia', 'epeiste', 'prime-1md'] },
  { id: 'bepo', name: 'Bepo', tags: ['heart', 'mink', 'sans-fruit'] },
  { id: 'kid', name: 'Eustass Kid', aliases: ['Kid', 'Captain Kid'], tags: ['kid', 'pire-generation', 'paramecia', 'haki-rois', 'prime-1md'] },
  { id: 'killer', name: 'Killer', tags: ['kid', 'pire-generation'] },
  { id: 'bonney', name: 'Jewelry Bonney', aliases: ['Bonney'], tags: ['pire-generation', 'paramecia'] },
  { id: 'urouge', name: 'Urouge', tags: ['pire-generation', 'paramecia'] },

  // Wano
  { id: 'kinemon', name: 'Kinemon', aliases: ['Kin\'emon'], tags: ['wano', 'paramecia', 'epeiste'] },
  { id: 'kanjuro', name: 'Kanjuro', tags: ['wano', 'paramecia'] },
  { id: 'denjiro', name: 'Denjiro', tags: ['wano', 'sans-fruit', 'epeiste'] },
  { id: 'raizo', name: 'Raizo', tags: ['wano', 'paramecia'] },
  { id: 'ashura', name: 'Ashura Doji', aliases: ['Ashura'], tags: ['wano', 'sans-fruit', 'epeiste'] },
  { id: 'kiku', name: 'Kikunojo', aliases: ['Kiku', 'O-Kiku'], tags: ['wano', 'sans-fruit', 'epeiste'] },
  { id: 'kawamatsu', name: 'Kawamatsu', tags: ['wano', 'sans-fruit', 'epeiste'] },
  { id: 'momonosuke', name: 'Kozuki Momonosuke', aliases: ['Momonosuke', 'Momo'], tags: ['wano', 'zoan'] },
  { id: 'orochi', name: 'Kurozumi Orochi', aliases: ['Orochi'], tags: ['wano', 'zoan'] },
  { id: 'ryuma', name: 'Ryuma', tags: ['wano', 'sans-fruit', 'epeiste'] },
  { id: 'inuarashi', name: 'Inuarashi', tags: ['mink', 'sans-fruit', 'epeiste'] },
  { id: 'nekomamushi', name: 'Nekomamushi', tags: ['mink', 'sans-fruit'] },
  { id: 'carrot', name: 'Carrot', tags: ['mink', 'sans-fruit'] },
  { id: 'pedro', name: 'Pedro', tags: ['mink', 'sans-fruit', 'epeiste'] },

  // Marine
  { id: 'garp', name: 'Monkey D. Garp', aliases: ['Garp'], tags: ['marine', 'sans-fruit', 'east-blue'] },
  { id: 'sengoku', name: 'Sengoku', tags: ['marine', 'zoan'] },
  { id: 'akainu', name: 'Sakazuki', aliases: ['Akainu'], tags: ['marine', 'logia'] },
  { id: 'kizaru', name: 'Borsalino', aliases: ['Kizaru'], tags: ['marine', 'logia'] },
  { id: 'fujitora', name: 'Issho', aliases: ['Fujitora'], tags: ['marine', 'paramecia', 'epeiste'] },
  { id: 'ryokugyu', name: 'Aramaki', aliases: ['Ryokugyu'], tags: ['marine', 'logia'] },
  { id: 'smoker', name: 'Smoker', tags: ['marine', 'logia'] },
  { id: 'tashigi', name: 'Tashigi', tags: ['marine', 'sans-fruit', 'epeiste'] },
  { id: 'coby', name: 'Koby', aliases: ['Coby'], tags: ['marine', 'sans-fruit'] },
  { id: 'hina', name: 'Hina', tags: ['marine', 'paramecia'] },
  { id: 'rosinante', name: 'Donquixote Rosinante', aliases: ['Corazon', 'Rosinante'], tags: ['marine', 'donquixote', 'paramecia'] },
  { id: 'vergo', name: 'Vergo', tags: ['marine', 'donquixote', 'sans-fruit'] },

  // Grands Corsaires
  { id: 'mihawk', name: 'Dracule Mihawk', aliases: ['Mihawk', 'Œil de Faucon'], tags: ['corsaire', 'sans-fruit', 'epeiste', 'prime-1md'] },
  { id: 'crocodile', name: 'Crocodile', aliases: ['Sir Crocodile', 'Mr. 0'], tags: ['corsaire', 'baroque', 'logia', 'prime-1md'] },
  { id: 'doflamingo', name: 'Donquixote Doflamingo', aliases: ['Doflamingo', 'Joker'], tags: ['corsaire', 'donquixote', 'paramecia', 'haki-rois'] },
  { id: 'hancock', name: 'Boa Hancock', aliases: ['Hancock'], tags: ['corsaire', 'paramecia', 'haki-rois'] },
  { id: 'kuma', name: 'Bartholomew Kuma', aliases: ['Kuma'], tags: ['corsaire', 'revo', 'paramecia'] },
  { id: 'moria', name: 'Gecko Moria', aliases: ['Moria'], tags: ['corsaire', 'paramecia'] },

  // Famille Donquixote
  { id: 'trebol', name: 'Trebol', tags: ['donquixote', 'paramecia'] },
  { id: 'diamante', name: 'Diamante', tags: ['donquixote', 'paramecia', 'epeiste'] },
  { id: 'pica', name: 'Pica', tags: ['donquixote', 'paramecia', 'epeiste'] },
  { id: 'sugar', name: 'Sugar', tags: ['donquixote', 'paramecia'] },
  { id: 'baby-5', name: 'Baby 5', tags: ['donquixote', 'paramecia'] },
  { id: 'bellamy', name: 'Bellamy', tags: ['donquixote', 'paramecia'] },

  // Armée révolutionnaire
  { id: 'dragon', name: 'Monkey D. Dragon', aliases: ['Dragon'], tags: ['revo', 'east-blue'] },
  { id: 'sabo', name: 'Sabo', tags: ['revo', 'logia', 'east-blue'] },
  { id: 'ivankov', name: 'Emporio Ivankov', aliases: ['Ivankov', 'Iva'], tags: ['revo', 'paramecia'] },
  { id: 'koala', name: 'Koala', tags: ['revo', 'sans-fruit'] },
  { id: 'belo-betty', name: 'Belo Betty', tags: ['revo', 'paramecia'] },
  { id: 'inazuma', name: 'Inazuma', tags: ['revo', 'paramecia'] },

  // Baroque Works
  { id: 'daz', name: 'Daz Bonez', aliases: ['Mr. 1'], tags: ['baroque', 'paramecia'] },
  { id: 'galdino', name: 'Galdino', aliases: ['Mr. 3'], tags: ['baroque', 'paramecia'] },
  { id: 'bon-clay', name: 'Bentham', aliases: ['Bon Clay', 'Mr. 2'], tags: ['baroque', 'paramecia'] },
  { id: 'mr-5', name: 'Gem', aliases: ['Mr. 5'], tags: ['baroque', 'paramecia'] },
  { id: 'vivi', name: 'Nefertari Vivi', aliases: ['Vivi', 'Miss Wednesday'], tags: ['baroque', 'sans-fruit'] },

  // CP9
  { id: 'lucci', name: 'Rob Lucci', aliases: ['Lucci'], tags: ['cp9', 'zoan'] },
  { id: 'kaku', name: 'Kaku', tags: ['cp9', 'zoan', 'epeiste'] },
  { id: 'jabra', name: 'Jabra', tags: ['cp9', 'zoan'] },
  { id: 'blueno', name: 'Blueno', tags: ['cp9', 'paramecia'] },
  { id: 'kalifa', name: 'Kalifa', tags: ['cp9', 'paramecia'] },
  { id: 'spandam', name: 'Spandam', tags: ['cp9', 'sans-fruit'] },

  // Hommes-poissons
  { id: 'arlong', name: 'Arlong', tags: ['homme-poisson', 'sans-fruit'] },
  { id: 'fisher-tiger', name: 'Fisher Tiger', tags: ['homme-poisson', 'sans-fruit'] },
  { id: 'hody', name: 'Hody Jones', aliases: ['Hody'], tags: ['homme-poisson', 'sans-fruit'] },
  { id: 'hatchan', name: 'Hatchan', aliases: ['Hachi'], tags: ['homme-poisson', 'sans-fruit', 'epeiste'] },

  // Autres
  { id: 'enel', name: 'Ener', aliases: ['Enel', 'Eneru'], tags: ['logia'] },
  { id: 'caesar', name: 'Caesar Clown', aliases: ['Caesar'], tags: ['logia'] },
]

export const characterById = new Map(characters.map((c) => [c.id, c]))

/** Nom affiché dans une case de grille : le surnom le plus connu quand le nom complet est trop long. */
export function shortName(c: Character): string {
  return c.name.length > 14 && c.aliases?.length ? c.aliases[0] : c.name
}

/** Minuscules, sans accents ni ponctuation : pour comparer ce que tape le joueur. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** Personnages dont le nom ou un alias contient la recherche. */
export function searchCharacters(query: string, exclude: Set<string>, limit = 8): Character[] {
  const q = normalize(query)
  if (q.length < 2) return []
  const starts: Character[] = []
  const contains: Character[] = []
  for (const c of characters) {
    if (exclude.has(c.id)) continue
    const names = [c.name, ...(c.aliases ?? [])].map(normalize)
    if (names.some((n) => n.startsWith(q) || n.split(' ').some((w) => w.startsWith(q)))) starts.push(c)
    else if (names.some((n) => n.includes(q))) contains.push(c)
  }
  return [...starts, ...contains].slice(0, limit)
}
