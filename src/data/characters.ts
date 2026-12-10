// Base de personnages partagée par tous les modes de jeu.
// Chaque personnage porte des « tags » : ce sont eux que vérifient les critères des grilles.
// Pour ajouter une image : mets le fichier dans public/images/personnages/ (ex. luffy.webp)
// puis ajoute image: 'images/personnages/luffy.webp'. Une URL complète marche aussi.

import images from './images.json'
import { AGE_AT_DEATH, AGE_FIXES_FROM, HINT_FIXES, HINT_FIXES_FROM, NO_FRUIT, TAG_FIXES } from './fixes'
import generated from './generated/characters.json'
import type { GameEntry, Hints, Level } from './characterInfo'

export type Tag =
  // Équipages et organisations
  | 'chapeau' | 'roger' | 'barbe-blanche' | 'big-mom' | 'kaido' | 'barbe-noire' | 'roux'
  | 'heart' | 'kid' | 'donquixote' | 'baroque' | 'cp9' | 'marine' | 'revo' | 'cross-guild'
  | 'rocks' | 'vinsmoke' | 'soleil' | 'grande-flotte'
  // Titres
  | 'corsaire' | 'yonko' | 'pire-generation'
  // Origines et peuples
  | 'wano' | 'east-blue' | 'homme-poisson' | 'mink' | 'geant'
  // Fruits du démon
  | 'paramecia' | 'zoan' | 'logia' | 'sans-fruit'
  // Capacités
  | 'epeiste' | 'haki-rois' | 'prime-1md'
  // Déduits des fiches du wiki (voir plus bas)
  | 'femme' | 'decede' | 'haki-armement' | 'haki-observation' | 'prime-500m'
  | 'north-blue' | 'south-blue' | 'west-blue' | 'apres-ellipse'

export interface Character {
  id: string
  name: string
  aliases?: string[] // autres noms acceptés dans la recherche
  tags: Tag[]
  image?: string
  difficulty?: Level // facilité à reconnaître le personnage (fiche complète : data/personnages.json)
  hints?: Hints // indices du mode « Devine le personnage »
}

// Personnages saisis à la main : leurs tags ont été vérifiés un par un et restent prioritaires.
export const manualCharacters: Character[] = [
  // Équipage du Chapeau de paille
  { id: 'luffy', name: 'Monkey D. Luffy', aliases: ['Luffy', 'Chapeau de paille'], tags: ['chapeau', 'yonko', 'pire-generation', 'zoan', 'haki-rois', 'prime-1md', 'east-blue'] },
  { id: 'zoro', name: 'Roronoa Zoro', aliases: ['Zoro'], tags: ['chapeau', 'pire-generation', 'sans-fruit', 'epeiste', 'haki-rois', 'prime-1md', 'east-blue'] },
  { id: 'nami', name: 'Nami', tags: ['chapeau', 'sans-fruit', 'east-blue'] },
  { id: 'usopp', name: 'Usopp', aliases: ['Sogeking'], tags: ['chapeau', 'sans-fruit', 'east-blue'] },
  { id: 'sanji', name: 'Vinsmoke Sanji', aliases: ['Sanji'], tags: ['chapeau', 'vinsmoke', 'sans-fruit', 'prime-1md', 'haki-rois'] },
  { id: 'chopper', name: 'Tony Tony Chopper', aliases: ['Chopper'], tags: ['chapeau', 'zoan'] },
  { id: 'robin', name: 'Nico Robin', aliases: ['Robin', 'Miss All Sunday'], tags: ['chapeau', 'baroque', 'paramecia', 'revo'] },
  { id: 'franky', name: 'Franky', aliases: ['Cutty Flam'], tags: ['chapeau', 'sans-fruit', 'epeiste'] },
  { id: 'brook', name: 'Brook', tags: ['chapeau', 'paramecia', 'epeiste'] },
  { id: 'jinbe', name: 'Jinbe', aliases: ['Jimbei'], tags: ['chapeau', 'soleil', 'homme-poisson', 'corsaire', 'big-mom', 'sans-fruit', 'prime-1md'] },

  // Équipage de Roger
  { id: 'roger', name: 'Gol D. Roger', aliases: ['Gold Roger', 'Roger'], tags: ['roger', 'sans-fruit', 'epeiste', 'haki-rois', 'prime-1md', 'east-blue'] },
  { id: 'rayleigh', name: 'Silvers Rayleigh', aliases: ['Rayleigh'], tags: ['roger', 'sans-fruit', 'epeiste', 'haki-rois'] },
  { id: 'oden', name: 'Kozuki Oden', aliases: ['Oden'], tags: ['roger', 'barbe-blanche', 'wano', 'sans-fruit', 'epeiste', 'haki-rois'] },
  { id: 'buggy', name: 'Buggy', aliases: ['Baggy', 'Buggy le Clown'], tags: ['roger', 'cross-guild', 'yonko', 'corsaire', 'paramecia', 'prime-1md'] },

  // Équipage du Roux
  { id: 'shanks', name: 'Shanks', aliases: ['Le Roux'], tags: ['roux', 'roger', 'yonko', 'sans-fruit', 'epeiste', 'haki-rois', 'prime-1md'] },
  { id: 'beckman', name: 'Benn Beckman', aliases: ['Beckman'], tags: ['roux', 'sans-fruit'] },
  { id: 'lucky-roux', name: 'Lucky Roux', tags: ['roux', 'sans-fruit'] },
  { id: 'yasopp', name: 'Yasopp', tags: ['roux', 'sans-fruit', 'east-blue'] },

  // Équipage de Barbe Blanche
  { id: 'whitebeard', name: 'Edward Newgate', aliases: ['Barbe Blanche', 'Whitebeard'], tags: ['barbe-blanche', 'rocks', 'yonko', 'paramecia', 'haki-rois', 'prime-1md'] },
  { id: 'ace', name: 'Portgas D. Ace', aliases: ['Ace'], tags: ['barbe-blanche', 'logia', 'haki-rois'] },
  { id: 'marco', name: 'Marco', aliases: ['Marco le Phénix'], tags: ['barbe-blanche', 'zoan', 'prime-1md'] },
  { id: 'jozu', name: 'Jozu', tags: ['barbe-blanche', 'paramecia'] },
  { id: 'vista', name: 'Vista', tags: ['barbe-blanche', 'sans-fruit', 'epeiste'] },
  { id: 'izo', name: 'Izo', tags: ['barbe-blanche', 'wano', 'sans-fruit'] },

  // Équipage de Barbe Noire
  { id: 'teach', name: 'Marshall D. Teach', aliases: ['Barbe Noire', 'Blackbeard', 'Teach'], tags: ['barbe-noire', 'barbe-blanche', 'yonko', 'corsaire', 'pire-generation', 'logia', 'paramecia', 'prime-1md'] },
  { id: 'shiryu', name: 'Shiryu', tags: ['barbe-noire', 'paramecia', 'epeiste'] },
  { id: 'van-augur', name: 'Van Augur', tags: ['barbe-noire', 'paramecia', 'east-blue'] },
  { id: 'burgess', name: 'Jesus Burgess', aliases: ['Burgess'], tags: ['barbe-noire', 'paramecia'] },
  { id: 'doc-q', name: 'Doc Q', tags: ['barbe-noire', 'paramecia'] },
  { id: 'pizarro', name: 'Avalo Pizarro', aliases: ['Pizarro'], tags: ['barbe-noire', 'paramecia'] },
  { id: 'devon', name: 'Catarina Devon', aliases: ['Devon'], tags: ['barbe-noire', 'zoan'] },
  { id: 'aokiji', name: 'Kuzan', aliases: ['Aokiji'], tags: ['barbe-noire', 'marine', 'logia', 'epeiste'] },

  // Équipage de Big Mom
  { id: 'big-mom', name: 'Charlotte Linlin', aliases: ['Big Mom'], tags: ['big-mom', 'rocks', 'yonko', 'paramecia', 'haki-rois', 'prime-1md', 'epeiste'] },
  { id: 'katakuri', name: 'Charlotte Katakuri', aliases: ['Katakuri'], tags: ['big-mom', 'paramecia', 'haki-rois', 'prime-1md'] },
  { id: 'smoothie', name: 'Charlotte Smoothie', aliases: ['Smoothie'], tags: ['big-mom', 'paramecia', 'epeiste'] },
  { id: 'cracker', name: 'Charlotte Cracker', aliases: ['Cracker'], tags: ['big-mom', 'paramecia', 'epeiste'] },
  { id: 'perospero', name: 'Charlotte Perospero', aliases: ['Perospero'], tags: ['big-mom', 'paramecia'] },
  { id: 'pudding', name: 'Charlotte Pudding', aliases: ['Pudding'], tags: ['big-mom', 'paramecia'] },
  { id: 'oven', name: 'Charlotte Oven', aliases: ['Oven'], tags: ['big-mom', 'paramecia'] },
  { id: 'daifuku', name: 'Charlotte Daifuku', aliases: ['Daifuku'], tags: ['big-mom', 'paramecia'] },
  { id: 'pekoms', name: 'Pekoms', tags: ['big-mom', 'mink', 'zoan'] },
  { id: 'bege', name: 'Capone Bege', aliases: ['Bege'], tags: ['big-mom', 'pire-generation', 'paramecia'] },

  // Équipage aux Cent Bêtes (Kaido)
  { id: 'kaido', name: 'Kaido', aliases: ['Kaidou'], tags: ['kaido', 'rocks', 'yonko', 'zoan', 'haki-rois', 'prime-1md'] },
  { id: 'king', name: 'King', aliases: ['Alber'], tags: ['kaido', 'zoan', 'prime-1md', 'epeiste'] },
  { id: 'queen', name: 'Queen', tags: ['kaido', 'zoan', 'prime-1md', 'epeiste'] },
  { id: 'jack', name: 'Jack', tags: ['kaido', 'zoan', 'prime-1md', 'homme-poisson', 'epeiste'] },
  { id: 'yamato', name: 'Yamato', tags: ['kaido', 'wano', 'zoan', 'haki-rois'] },
  { id: 'page-one', name: 'Page One', tags: ['kaido', 'zoan'] },
  { id: 'ulti', name: 'Ulti', tags: ['kaido', 'zoan'] },
  { id: 'whos-who', name: "Who's Who", tags: ['kaido', 'cp9', 'zoan'] },
  { id: 'sasaki', name: 'Sasaki', tags: ['kaido', 'zoan', 'homme-poisson', 'epeiste'] },
  { id: 'black-maria', name: 'Black Maria', tags: ['kaido', 'zoan', 'wano'] },
  { id: 'drake', name: 'X Drake', aliases: ['Drake'], tags: ['kaido', 'marine', 'pire-generation', 'zoan', 'epeiste'] },
  { id: 'hawkins', name: 'Basil Hawkins', aliases: ['Hawkins'], tags: ['kaido', 'pire-generation', 'paramecia', 'epeiste'] },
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
  { id: 'kanjuro', name: 'Kanjuro', tags: ['wano', 'paramecia', 'kaido'] },
  { id: 'denjiro', name: 'Denjiro', tags: ['wano', 'sans-fruit', 'epeiste'] },
  { id: 'raizo', name: 'Raizo', tags: ['wano', 'paramecia', 'epeiste'] },
  { id: 'ashura', name: 'Ashura Doji', aliases: ['Ashura'], tags: ['wano', 'sans-fruit', 'epeiste'] },
  { id: 'kiku', name: 'Kikunojo', aliases: ['Kiku', 'O-Kiku'], tags: ['wano', 'sans-fruit', 'epeiste'] },
  { id: 'kawamatsu', name: 'Kawamatsu', tags: ['wano', 'sans-fruit', 'epeiste', 'homme-poisson'] },
  { id: 'momonosuke', name: 'Kozuki Momonosuke', aliases: ['Momonosuke', 'Momo'], tags: ['wano', 'zoan', 'epeiste'] },
  { id: 'orochi', name: 'Kurozumi Orochi', aliases: ['Orochi'], tags: ['wano', 'zoan'] },
  { id: 'ryuma', name: 'Ryuma', tags: ['wano', 'sans-fruit', 'epeiste'] },
  { id: 'inuarashi', name: 'Inuarashi', tags: ['mink', 'roger', 'sans-fruit', 'epeiste', 'barbe-blanche'] },
  { id: 'nekomamushi', name: 'Nekomamushi', tags: ['mink', 'roger', 'sans-fruit', 'barbe-blanche'] },
  { id: 'carrot', name: 'Carrot', tags: ['mink', 'sans-fruit'] },
  { id: 'pedro', name: 'Pedro', tags: ['mink', 'sans-fruit', 'epeiste'] },

  // Marine
  { id: 'garp', name: 'Monkey D. Garp', aliases: ['Garp'], tags: ['marine', 'sans-fruit', 'east-blue', 'haki-rois'] },
  { id: 'sengoku', name: 'Sengoku', tags: ['marine', 'zoan', 'haki-rois'] },
  { id: 'akainu', name: 'Sakazuki', aliases: ['Akainu'], tags: ['marine', 'logia'] },
  { id: 'kizaru', name: 'Borsalino', aliases: ['Kizaru'], tags: ['marine', 'logia', 'epeiste'] },
  { id: 'fujitora', name: 'Issho', aliases: ['Fujitora'], tags: ['marine', 'paramecia', 'epeiste'] },
  { id: 'ryokugyu', name: 'Aramaki', aliases: ['Ryokugyu'], tags: ['marine', 'logia'] },
  { id: 'smoker', name: 'Smoker', tags: ['marine', 'logia'] },
  { id: 'tashigi', name: 'Tashigi', tags: ['marine', 'sans-fruit', 'epeiste', 'east-blue'] },
  { id: 'coby', name: 'Koby', aliases: ['Coby'], tags: ['marine', 'sans-fruit', 'east-blue'] },
  { id: 'hina', name: 'Hina', tags: ['marine', 'paramecia'] },
  { id: 'rosinante', name: 'Donquixote Rosinante', aliases: ['Corazon', 'Rosinante'], tags: ['marine', 'donquixote', 'paramecia'] },
  { id: 'vergo', name: 'Vergo', tags: ['marine', 'donquixote', 'sans-fruit'] },

  // Grands Corsaires
  { id: 'mihawk', name: 'Dracule Mihawk', aliases: ['Mihawk', 'Œil de Faucon'], tags: ['corsaire', 'cross-guild', 'sans-fruit', 'epeiste', 'prime-1md'] },
  { id: 'crocodile', name: 'Crocodile', aliases: ['Sir Crocodile', 'Mr. 0'], tags: ['corsaire', 'cross-guild', 'baroque', 'logia', 'prime-1md'] },
  { id: 'doflamingo', name: 'Donquixote Doflamingo', aliases: ['Doflamingo', 'Joker'], tags: ['corsaire', 'donquixote', 'paramecia', 'haki-rois'] },
  { id: 'hancock', name: 'Boa Hancock', aliases: ['Hancock'], tags: ['corsaire', 'paramecia', 'haki-rois', 'prime-1md'] },
  { id: 'kuma', name: 'Bartholomew Kuma', aliases: ['Kuma'], tags: ['corsaire', 'revo', 'paramecia'] },
  { id: 'moria', name: 'Gecko Moria', aliases: ['Moria'], tags: ['corsaire', 'paramecia', 'epeiste'] },

  // Famille Donquixote
  { id: 'trebol', name: 'Trebol', tags: ['donquixote', 'paramecia'] },
  { id: 'diamante', name: 'Diamante', tags: ['donquixote', 'paramecia', 'epeiste'] },
  { id: 'pica', name: 'Pica', tags: ['donquixote', 'paramecia', 'epeiste'] },
  { id: 'sugar', name: 'Sugar', tags: ['donquixote', 'paramecia'] },
  { id: 'baby-5', name: 'Baby 5', tags: ['donquixote', 'paramecia', 'grande-flotte'] },
  { id: 'bellamy', name: 'Bellamy', tags: ['donquixote', 'paramecia'] },

  // Armée révolutionnaire
  { id: 'dragon', name: 'Monkey D. Dragon', aliases: ['Dragon'], tags: ['revo', 'east-blue', 'marine'] },
  { id: 'sabo', name: 'Sabo', tags: ['revo', 'logia', 'east-blue'] },
  { id: 'ivankov', name: 'Emporio Ivankov', aliases: ['Ivankov', 'Iva'], tags: ['revo', 'paramecia'] },
  { id: 'koala', name: 'Koala', tags: ['revo', 'sans-fruit', 'soleil'] },
  { id: 'belo-betty', name: 'Belo Betty', tags: ['revo', 'paramecia', 'east-blue'] },
  { id: 'inazuma', name: 'Inazuma', tags: ['revo', 'paramecia'] },

  // Baroque Works
  { id: 'daz', name: 'Daz Bonez', aliases: ['Mr. 1'], tags: ['baroque', 'cross-guild', 'paramecia'] },
  { id: 'galdino', name: 'Galdino', aliases: ['Mr. 3'], tags: ['baroque', 'cross-guild', 'paramecia'] },
  { id: 'bon-clay', name: 'Bentham', aliases: ['Bon Clay', 'Mr. 2'], tags: ['baroque', 'paramecia', 'east-blue'] },
  { id: 'mr-5', name: 'Gem', aliases: ['Mr. 5'], tags: ['baroque', 'paramecia'] },
  { id: 'vivi', name: 'Nefertari Vivi', aliases: ['Vivi', 'Miss Wednesday'], tags: ['baroque', 'sans-fruit'] },

  // CP9
  { id: 'lucci', name: 'Rob Lucci', aliases: ['Lucci'], tags: ['cp9', 'zoan'] },
  { id: 'kaku', name: 'Kaku', tags: ['cp9', 'zoan', 'epeiste', 'east-blue'] },
  { id: 'jabra', name: 'Jabra', tags: ['cp9', 'zoan'] },
  { id: 'blueno', name: 'Blueno', tags: ['cp9', 'paramecia'] },
  { id: 'kalifa', name: 'Kalifa', tags: ['cp9', 'paramecia'] },
  { id: 'spandam', name: 'Spandam', tags: ['cp9', 'sans-fruit', 'epeiste'] },

  // Hommes-poissons
  { id: 'arlong', name: 'Arlong', tags: ['homme-poisson', 'soleil', 'sans-fruit', 'epeiste'] },
  { id: 'fisher-tiger', name: 'Fisher Tiger', tags: ['homme-poisson', 'soleil', 'sans-fruit', 'epeiste'] },
  { id: 'hody', name: 'Hody Jones', aliases: ['Hody'], tags: ['homme-poisson', 'sans-fruit'] },
  { id: 'hatchan', name: 'Hatchan', aliases: ['Hachi'], tags: ['homme-poisson', 'soleil', 'sans-fruit', 'epeiste'] },

  // Autres
  { id: 'enel', name: 'Ener', aliases: ['Enel', 'Eneru'], tags: ['logia'] },
  { id: 'caesar', name: 'Caesar Clown', aliases: ['Caesar'], tags: ['logia', 'donquixote', 'marine', 'epeiste'] },

  // --- Ajouts (2e vague) ---

  // Équipage du Roux
  { id: 'rockstar', name: 'Rockstar', tags: ['roux', 'epeiste'] },
  { id: 'limejuice', name: 'Limejuice', tags: ['roux'] },
  { id: 'bonk-punch', name: 'Bonk Punch', tags: ['roux'] },
  { id: 'building-snake', name: 'Building Snake', tags: ['roux'] },
  { id: 'hongo', name: 'Hongo', tags: ['roux'] },
  { id: 'howling-gab', name: 'Howling Gab', tags: ['roux'] },

  // Équipage du Heart et de Kid
  { id: 'penguin', name: 'Penguin', tags: ['heart'] },
  { id: 'shachi', name: 'Shachi', tags: ['heart', 'epeiste'] },
  { id: 'jean-bart', name: 'Jean Bart', tags: ['heart'] },
  { id: 'heat', name: 'Heat', tags: ['kid'] },
  { id: 'wire', name: 'Wire', tags: ['kid'] },

  // Équipage de Roger
  { id: 'crocus', name: 'Crocus', tags: ['roger'] },
  { id: 'gaban', name: 'Scopper Gaban', aliases: ['Gaban'], tags: ['roger', 'haki-rois'] },
  { id: 'toki', name: 'Kozuki Toki', aliases: ['Toki'], tags: ['roger', 'paramecia', 'barbe-blanche', 'epeiste'] },

  // Équipage de Barbe Blanche
  { id: 'thatch', name: 'Thatch', tags: ['barbe-blanche'] },
  { id: 'namur', name: 'Namur', tags: ['barbe-blanche', 'homme-poisson'] },
  { id: 'haruta', name: 'Haruta', tags: ['barbe-blanche', 'epeiste'] },
  { id: 'fossa', name: 'Fossa', tags: ['barbe-blanche', 'epeiste'] },
  { id: 'blamenco', name: 'Blamenco', tags: ['barbe-blanche'] },
  { id: 'rakuyo', name: 'Rakuyo', tags: ['barbe-blanche'] },
  { id: 'curiel', name: 'Curiel', tags: ['barbe-blanche'] },

  // Équipage de Barbe Noire
  { id: 'laffitte', name: 'Laffitte', tags: ['barbe-noire'] },
  { id: 'wolf', name: 'Sanjuan Wolf', aliases: ['Wolf'], tags: ['barbe-noire', 'geant'] },
  { id: 'vasco-shot', name: 'Vasco Shot', tags: ['barbe-noire'] },

  // Équipage de Big Mom
  { id: 'brulee', name: 'Charlotte Brûlée', aliases: ['Brûlée'], tags: ['big-mom', 'paramecia'] },
  { id: 'opera', name: 'Charlotte Opera', aliases: ['Opera'], tags: ['big-mom', 'paramecia'] },
  { id: 'mont-d-or', name: "Charlotte Mont-d'Or", aliases: ["Mont-d'Or"], tags: ['big-mom', 'paramecia'] },
  { id: 'galette', name: 'Charlotte Galette', aliases: ['Galette'], tags: ['big-mom', 'paramecia'] },
  { id: 'streusen', name: 'Streusen', tags: ['big-mom', 'paramecia'] },
  { id: 'tamago', name: 'Baron Tamago', aliases: ['Tamago'], tags: ['big-mom'] },
  { id: 'aladine', name: 'Aladine', tags: ['big-mom', 'soleil', 'homme-poisson'] },

  // Équipage aux Cent Bêtes
  { id: 'holdem', name: 'Holdem', tags: ['kaido', 'zoan'] },
  { id: 'speed', name: 'Speed', tags: ['kaido', 'zoan', 'wano'] },
  { id: 'babanuki', name: 'Babanuki', tags: ['kaido', 'zoan'] },

  // Cross Guild (et anciens de l'équipage de Buggy)
  { id: 'alvida', name: 'Alvida', tags: ['cross-guild', 'paramecia', 'east-blue'] },
  { id: 'cabaji', name: 'Cabaji', tags: ['cross-guild', 'epeiste', 'east-blue'] },
  { id: 'mohji', name: 'Mohji', tags: ['cross-guild', 'east-blue'] },

  // Wano
  { id: 'hiyori', name: 'Kozuki Hiyori', aliases: ['Hiyori', 'Komurasaki'], tags: ['wano'] },
  { id: 'sukiyaki', name: 'Kozuki Sukiyaki', aliases: ['Sukiyaki', 'Tenguyama Hitetsu'], tags: ['wano', 'epeiste'] },
  { id: 'hyogoro', name: 'Hyogoro', tags: ['wano', 'epeiste'] },
  { id: 'ushimaru', name: 'Shimotsuki Ushimaru', aliases: ['Ushimaru'], tags: ['wano', 'epeiste'] },
  { id: 'tama', name: 'Tama', aliases: ['O-Tama'], tags: ['wano', 'paramecia'] },
  { id: 'shinobu', name: 'Shinobu', tags: ['wano', 'paramecia'] },

  // Minks
  { id: 'wanda', name: 'Wanda', tags: ['mink', 'epeiste'] },
  { id: 'shishilian', name: 'Shishilian', tags: ['mink', 'epeiste'] },

  // Hommes-poissons et sirènes
  { id: 'kuroobi', name: 'Kuroobi', tags: ['homme-poisson', 'soleil', 'sans-fruit'] },
  { id: 'chu', name: 'Chu', tags: ['homme-poisson', 'soleil', 'sans-fruit'] },
  { id: 'vander-decken', name: 'Vander Decken IX', aliases: ['Vander Decken'], tags: ['homme-poisson', 'paramecia'] },
  { id: 'neptune', name: 'Neptune', aliases: ['Roi Neptune'], tags: ['homme-poisson', 'sans-fruit'] },
  { id: 'shirahoshi', name: 'Shirahoshi', tags: ['homme-poisson', 'sans-fruit'] },
  { id: 'camie', name: 'Camie', tags: ['homme-poisson', 'sans-fruit'] },
  { id: 'hack', name: 'Hack', tags: ['homme-poisson', 'revo', 'sans-fruit'] },

  // Armée révolutionnaire
  { id: 'morley', name: 'Morley', tags: ['revo', 'geant', 'paramecia'] },

  // Baroque Works
  { id: 'paula', name: 'Paula', aliases: ['Miss Doublefinger'], tags: ['baroque', 'paramecia'] },
  { id: 'mikita', name: 'Mikita', aliases: ['Miss Valentine'], tags: ['baroque', 'paramecia'] },
  { id: 'marianne', name: 'Marianne', aliases: ['Miss Goldenweek'], tags: ['baroque'] },
  { id: 'babe', name: 'Babe', aliases: ['Mr. 4'], tags: ['baroque'] },
  { id: 'igaram', name: 'Igaram', aliases: ['Mr. 8'], tags: ['baroque'] },

  // CP9
  { id: 'fukuro', name: 'Fukuro', tags: ['cp9', 'sans-fruit'] },
  { id: 'kumadori', name: 'Kumadori', tags: ['cp9', 'sans-fruit'] },

  // Marine
  { id: 'tsuru', name: 'Tsuru', tags: ['marine', 'paramecia'] },
  { id: 'zephyr', name: 'Zephyr', aliases: ['Z'], tags: ['marine', 'sans-fruit'] },
  { id: 'helmeppo', name: 'Helmeppo', tags: ['marine', 'epeiste'] },
  { id: 'sentomaru', name: 'Sentomaru', tags: ['marine', 'sans-fruit'] },
  { id: 'momonga', name: 'Momonga', tags: ['marine', 'epeiste'] },
  { id: 'doberman', name: 'Doberman', tags: ['marine', 'epeiste'] },
  { id: 'bastille', name: 'Bastille', tags: ['marine', 'epeiste'] },
  { id: 'morgan', name: 'Morgan', aliases: ['Morgan main de hache'], tags: ['marine'] },
  { id: 'saul', name: 'Jaguar D. Saul', aliases: ['Saul'], tags: ['marine', 'geant'] },

  // Grands Corsaires
  { id: 'weevil', name: 'Edward Weevil', aliases: ['Weevil'], tags: ['corsaire'] },

  // Famille Donquixote
  { id: 'gladius', name: 'Gladius', tags: ['donquixote', 'paramecia'] },
  { id: 'senor-pink', name: 'Señor Pink', tags: ['donquixote', 'paramecia'] },
  { id: 'machvise', name: 'Machvise', tags: ['donquixote', 'paramecia'] },
  { id: 'buffalo', name: 'Buffalo', tags: ['donquixote', 'paramecia'] },
  { id: 'jora', name: 'Jora', tags: ['donquixote', 'paramecia'] },
  { id: 'monet', name: 'Monet', tags: ['donquixote', 'logia'] },
  { id: 'dellinger', name: 'Dellinger', tags: ['donquixote', 'homme-poisson'] },

  // Géants
  { id: 'dorry', name: 'Dorry', tags: ['geant', 'sans-fruit', 'epeiste', 'prime-1md'] },
  { id: 'brogy', name: 'Brogy', tags: ['geant', 'sans-fruit', 'prime-1md'] },
  { id: 'hajrudin', name: 'Hajrudin', tags: ['grande-flotte', 'geant', 'sans-fruit'] },
  { id: 'oimo', name: 'Oimo', tags: ['geant'] },
  { id: 'kashii', name: 'Kashii', tags: ['geant'] },

  // Autres
  { id: 'kuro', name: 'Kuro', aliases: ['Capitaine Kuro', 'Klahadore'], tags: ['sans-fruit', 'east-blue'] },
  { id: 'krieg', name: 'Don Krieg', aliases: ['Krieg'], tags: ['sans-fruit', 'east-blue'] },
  { id: 'pell', name: 'Pell', tags: ['zoan', 'epeiste'] },
  { id: 'chaka', name: 'Chaka', tags: ['zoan'] },
  { id: 'bartolomeo', name: 'Bartolomeo', tags: ['grande-flotte', 'paramecia', 'east-blue'] },
  { id: 'cavendish', name: 'Cavendish', tags: ['grande-flotte', 'epeiste', 'sans-fruit'] },
  { id: 'kyros', name: 'Kyros', tags: ['epeiste', 'sans-fruit'] },
  { id: 'rebecca', name: 'Rebecca', tags: ['epeiste', 'sans-fruit'] },
  { id: 'absalom', name: 'Absalom', tags: ['paramecia'] },
  { id: 'perona', name: 'Perona', tags: ['paramecia'] },
  { id: 'wapol', name: 'Wapol', tags: ['paramecia'] },
  { id: 'foxy', name: 'Foxy', tags: ['paramecia'] },

  // --- Ajouts (3e vague) ---

  // Pirates de Rocks
  { id: 'xebec', name: 'Rocks D. Xebec', aliases: ['Rocks', 'Xebec'], tags: ['rocks', 'haki-rois', 'epeiste'] },
  { id: 'shiki', name: 'Shiki', aliases: ['Le Lion d\'Or'], tags: ['rocks', 'paramecia', 'epeiste'] },
  { id: 'captain-john', name: 'Captain John', aliases: ['John'], tags: ['rocks'] },
  { id: 'stussy', name: 'Stussy', tags: ['rocks', 'zoan'] },
  { id: 'gloriosa', name: 'Gloriosa', aliases: ['Nyon'], tags: ['rocks'] },
  { id: 'wang-zhi', name: 'Wang Zhi', tags: ['rocks'] },

  // Famille Vinsmoke
  { id: 'judge', name: 'Vinsmoke Judge', aliases: ['Judge'], tags: ['vinsmoke', 'sans-fruit'] },
  { id: 'reiju', name: 'Vinsmoke Reiju', aliases: ['Reiju'], tags: ['vinsmoke', 'sans-fruit'] },
  { id: 'ichiji', name: 'Vinsmoke Ichiji', aliases: ['Ichiji'], tags: ['vinsmoke', 'sans-fruit'] },
  { id: 'niji', name: 'Vinsmoke Niji', aliases: ['Niji'], tags: ['vinsmoke', 'sans-fruit', 'epeiste'] },
  { id: 'yonji', name: 'Vinsmoke Yonji', aliases: ['Yonji'], tags: ['vinsmoke', 'sans-fruit'] },

  // Pirates du Soleil
  { id: 'wadatsumi', name: 'Wadatsumi', tags: ['soleil', 'homme-poisson'] },

  // Hommes-poissons de l'île des Hommes-poissons
  { id: 'dosun', name: 'Dosun', tags: ['homme-poisson'] },
  { id: 'zeo', name: 'Zeo', tags: ['homme-poisson'] },
  { id: 'ikaros-much', name: 'Ikaros Much', aliases: ['Ikaros'], tags: ['homme-poisson'] },

  // Équipage de Roger
  { id: 'douglas-bullet', name: 'Douglas Bullet', aliases: ['Bullet'], tags: ['roger', 'paramecia'] },

  // Équipage de Big Mom
  { id: 'amande', name: 'Charlotte Amande', aliases: ['Amande'], tags: ['big-mom', 'epeiste'] },
  { id: 'flampe', name: 'Charlotte Flampe', aliases: ['Flampe'], tags: ['big-mom'] },
  { id: 'lola', name: 'Charlotte Lola', aliases: ['Lola'], tags: ['big-mom'] },
  { id: 'chiffon', name: 'Charlotte Chiffon', aliases: ['Chiffon'], tags: ['big-mom'] },

  // Marine
  { id: 'kong', name: 'Kong', tags: ['marine'] },
  { id: 'brannew', name: 'Brannew', tags: ['marine'] },
  { id: 'hibari', name: 'Hibari', tags: ['marine'] },
  { id: 'isuka', name: 'Isuka', tags: ['marine', 'epeiste'] },
  { id: 'ain', name: 'Ain', tags: ['marine', 'paramecia'] },
  { id: 'binz', name: 'Binz', tags: ['marine', 'paramecia'] },

  // Armée révolutionnaire
  { id: 'lindbergh', name: 'Lindbergh', tags: ['revo', 'mink'] },
  { id: 'karasu', name: 'Karasu', tags: ['revo', 'logia'] },

  // Famille Donquixote
  { id: 'lao-g', name: 'Lao G', tags: ['donquixote'] },

  // Kuja
  { id: 'sandersonia', name: 'Boa Sandersonia', aliases: ['Sandersonia'], tags: ['zoan'] },
  { id: 'marigold', name: 'Boa Marigold', aliases: ['Marigold'], tags: ['zoan'] },

  // East Blue
  { id: 'kaya', name: 'Kaya', tags: ['east-blue'] },
  { id: 'makino', name: 'Makino', tags: ['east-blue'] },
  { id: 'genzo', name: 'Genzo', tags: ['east-blue'] },
  { id: 'kuina', name: 'Kuina', tags: ['east-blue', 'epeiste'] },
  { id: 'koshiro', name: 'Koshiro', tags: ['east-blue', 'epeiste'] },

  // Dressrosa
  { id: 'viola', name: 'Viola', aliases: ['Violet'], tags: ['paramecia', 'donquixote'] },
  { id: 'leo', name: 'Leo', tags: ['grande-flotte', 'paramecia'] },

  // Impel Down, Egghead et autres
  { id: 'magellan', name: 'Magellan', tags: ['paramecia'] },
  { id: 'hannyabal', name: 'Hannyabal', tags: [] },
  { id: 'vegapunk', name: 'Vegapunk', aliases: ['Dr Vegapunk'], tags: ['paramecia', 'marine'] },

  // --- Ajouts (4e vague) ---

  // Marine
  { id: 'gion', name: 'Gion', aliases: ['Momousagi'], tags: ['marine', 'epeiste'] },
  { id: 'tokikake', name: 'Tokikake', aliases: ['Chaton'], tags: ['marine'] },
  { id: 'yamakaji', name: 'Yamakaji', tags: ['marine'] },
  { id: 'onigumo', name: 'Onigumo', tags: ['marine'] },
  { id: 'kujaku', name: 'Kujaku', tags: ['marine', 'paramecia'] },
  { id: 'jango', name: 'Jango', tags: ['marine', 'sans-fruit', 'east-blue'] },
  { id: 'fullbody', name: 'Fullbody', tags: ['marine', 'sans-fruit'] },
  { id: 't-bone', name: 'T-Bone', tags: ['marine', 'epeiste'] },
  { id: 'shu', name: 'Shu', tags: ['marine', 'paramecia'] },

  // Équipage de Big Mom
  { id: 'snack', name: 'Charlotte Snack', aliases: ['Snack'], tags: ['big-mom'] },
  { id: 'compote', name: 'Charlotte Compote', aliases: ['Compote'], tags: ['big-mom'] },

  // Wano
  { id: 'yasuie', name: 'Shimotsuki Yasuie', aliases: ['Yasuie'], tags: ['wano', 'sans-fruit'] },
  { id: 'toko', name: 'Toko', tags: ['wano'] },
  { id: 'fukurokuju', name: 'Fukurokuju', tags: ['wano'] },

  // Grande flotte du Chapeau de paille
  { id: 'sai', name: 'Sai', tags: ['grande-flotte', 'sans-fruit'] },
  { id: 'ideo', name: 'Ideo', tags: ['grande-flotte', 'sans-fruit'] },
  { id: 'orlumbus', name: 'Orlumbus', tags: ['grande-flotte', 'sans-fruit'] },

  // Hommes-poissons et sirènes
  { id: 'fukaboshi', name: 'Fukaboshi', tags: ['homme-poisson'] },
  { id: 'ryuboshi', name: 'Ryuboshi', tags: ['homme-poisson'] },
  { id: 'manboshi', name: 'Manboshi', tags: ['homme-poisson'] },
  { id: 'otohime', name: 'Otohime', aliases: ['Reine Otohime'], tags: ['homme-poisson'] },
  { id: 'shirley', name: 'Madame Shirley', aliases: ['Shirley'], tags: ['homme-poisson'] },

  // Géants
  { id: 'little-oars', name: 'Little Oars Jr.', aliases: ['Oars Jr.'], tags: ['geant', 'epeiste'] },

  // Autres
  { id: 'zeff', name: 'Zeff', aliases: ['Zeff aux pieds rouges'], tags: ['sans-fruit', 'east-blue'] },
  { id: 'dalton', name: 'Dalton', tags: ['zoan'] },
  { id: 'kureha', name: 'Kureha', aliases: ['Dr Kureha'], tags: [] },
]

// Base complète : les personnages saisis à la main, enrichis par le pipeline (scripts/characters/),
// plus les personnages que le pipeline a ajoutés. Pour la mettre à jour : npm run persos -- --apply
export const characters: Character[] = manualCharacters.map((c) => ({ ...c }))
{
  const byId = new Map(characters.map((c) => [c.id, c]))
  for (const g of generated as GameEntry[]) {
    const c = byId.get(g.id)
    if (c) {
      // Personnage déjà saisi : on garde son nom et ses tags, on ajoute le niveau et les autres orthographes.
      c.difficulty = g.difficulty
      c.hints = g.hints
      const known = new Set([c.name, ...(c.aliases ?? [])].map(normalize))
      const extra = [...new Set([g.name, ...g.aliases])].filter((a) => !known.has(normalize(a)))
      if (extra.length) c.aliases = [...(c.aliases ?? []), ...extra]
      c.image ??= g.image ?? undefined
    } else {
      characters.push({ id: g.id, name: g.name, aliases: g.aliases, tags: g.tags, image: g.image ?? undefined, difficulty: g.difficulty, hints: g.hints })
    }
  }
}

// Corrections vérifiées (src/data/fixes.ts) : indices d'abord, car les critères déduits en dépendent.
// Les défis du jour déjà publiés gardent les anciens indices (voir hintsOn) : même partie pour tout le monde.
// Chaque vague de corrections a sa date : on garde les indices d'avant pour les jours antérieurs.
const fixLayers = [
  { from: HINT_FIXES_FROM, fixes: HINT_FIXES, before: new Map<string, Hints>() },
  { from: AGE_FIXES_FROM, fixes: AGE_AT_DEATH, before: new Map<string, Hints>() },
]
for (const layer of fixLayers) {
  for (const c of characters) {
    const fix = layer.fixes[c.id]
    if (fix && c.hints) {
      layer.before.set(c.id, c.hints)
      c.hints = { ...c.hints, ...fix }
    }
  }
}

/** Indices utilisés pour un défi du jour : ceux d'avant chaque vague de corrections pour les jours déjà publiés. */
export function hintsOn(c: Character, day: string | null): Hints | undefined {
  if (day) for (const layer of fixLayers) if (day < layer.from && layer.before.has(c.id)) return layer.before.get(c.id)
  return c.hints
}
const noFruit = new Set(NO_FRUIT)
for (const c of characters) {
  if (!noFruit.has(c.id)) continue
  if (!c.tags.includes('sans-fruit')) c.tags.push('sans-fruit')
  if (c.hints && !c.hints.fruit) c.hints = { ...c.hints, fruit: 'Aucun' }
}

// Critères déduits des fiches du wiki (indices), pour tous les personnages qui en ont une.
// Ils ne disent jamais « non » à tort sur un fait connu : sans information, le tag est simplement absent.
const SEA_TAGS: Record<string, Tag> = { 'North Blue': 'north-blue', 'South Blue': 'south-blue', 'West Blue': 'west-blue' }
for (const c of characters) {
  const h = c.hints
  const add = (t: Tag | undefined, ok = true) => {
    if (t && ok && !c.tags.includes(t)) c.tags.push(t)
  }
  add('prime-500m', c.tags.includes('prime-1md'))
  if (!h) continue
  add('femme', h.gender === 'femme')
  add('decede', h.dead)
  add('haki-armement', !!h.haki?.includes('armement'))
  add('haki-observation', !!h.haki?.includes('observation'))
  add('prime-500m', (h.bounty ?? 0) >= 500_000_000)
  add('prime-1md', (h.bounty ?? 0) >= 1_000_000_000)
  add(h.sea ? SEA_TAGS[h.sea] : undefined)
  add('east-blue', h.sea === 'East Blue')
  add('apres-ellipse', (h.chapter ?? 0) >= 598) // chapitre 598 : retour à Sabaody, deux ans plus tard
}

for (const c of characters) {
  const fix = TAG_FIXES[c.id]
  if (!fix) continue
  for (const t of fix.add ?? []) if (!c.tags.includes(t)) c.tags.push(t)
  if (fix.remove) c.tags = c.tags.filter((t) => !fix.remove!.includes(t))
}

// Photos : adresses des images du wiki One Piece, générées par scripts/fetch-images.ts.
// Une image indiquée à la main dans la fiche (champ image) reste prioritaire.
for (const c of characters) c.image ??= (images as Record<string, string>)[c.id]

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

// Index de recherche calculé une fois : noms et alias normalisés, avec et sans espaces.
const searchIndex = characters.map((c) => {
  const names = [...new Set([c.name, ...(c.aliases ?? [])].map(normalize))].filter(Boolean)
  return { c, names, words: [...new Set(names.flatMap((n) => n.split(' ')))], compact: names.map((n) => n.replace(/ /g, '')) }
})

/** Distance d'édition (avec inversion de deux lettres) bornée : vrai si elle est au plus `max`. */
export function withinEdits(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false
  let prev2: number[] = []
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let best = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1)
      cur.push(v)
      best = Math.min(best, v)
    }
    if (best > max) return false
    prev2 = prev
    prev = cur
  }
  return prev[b.length] <= max
}

/**
 * Personnages dont le nom ou un alias correspond à la recherche : sans tenir compte des accents,
 * majuscules, tirets, apostrophes et espaces. Ceux dont un mot commence par la recherche d'abord,
 * puis ceux qui la contiennent, puis (seulement s'il en manque) les fautes de frappe : une lettre
 * de travers à partir de 4 lettres, deux à partir de 8.
 */
export function searchCharacters(query: string, exclude: Set<string>, limit = 8): Character[] {
  const q = normalize(query)
  if (q.length < 2) return []
  const qc = q.replace(/ /g, '')
  const starts: Character[] = []
  const contains: Character[] = []
  for (const { c, names, compact } of searchIndex) {
    if (exclude.has(c.id)) continue
    if (names.some((n) => n.startsWith(q) || n.split(' ').some((w) => w.startsWith(q))) || compact.some((n) => n.startsWith(qc))) starts.push(c)
    else if (names.some((n) => n.includes(q)) || compact.some((n) => n.includes(qc))) contains.push(c)
  }
  const found = [...starts, ...contains]
  if (found.length >= limit || qc.length < 4) return found.slice(0, limit)
  const max = qc.length >= 8 ? 2 : 1
  const seen = new Set(found.map((c) => c.id))
  for (const { c, words, compact } of searchIndex) {
    if (found.length >= limit) break
    if (exclude.has(c.id) || seen.has(c.id)) continue
    const near = (w: string) => withinEdits(qc, w, max) || (w.length > qc.length && withinEdits(qc, w.slice(0, qc.length), max))
    if (words.some(near) || compact.some(near)) found.push(c)
  }
  return found.slice(0, limit)
}
