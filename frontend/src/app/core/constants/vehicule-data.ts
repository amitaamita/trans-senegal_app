/*
 * ===== À QUOI SERT CE FICHIER =====
 * Ce n'est pas un écran : c'est une petite « base de connaissances » écrite en dur dans le code
 * (une constante) sur les véhicules courants au Sénégal : marques, modèles, et nombre de places
 * conseillé. Elle sert à pré-remplir les formulaires d'ajout de véhicule (écrans compagnie
 * et admin de gestion des véhicules) : on choisit « Toyota » puis « HiAce » et le formulaire
 * propose 15 places, type MINIBUS.
 * APPELLE LE SERVEUR : aucune adresse d'API.
 * DANS LE PARCOURS : hors parcours passager ; utilisé lors de l'enregistrement d'un véhicule.
 */

// Une marque et la liste de ses modèles (ex. Toyota → HiAce, Coaster…).
export interface MarqueVehicule {
  nom: string;
  modeles: string[];
}

// Suggestion renvoyée par getRecommendedSpecs : nombre de places et type de véhicule.
export interface VehicleSpecsSuggestion {
  nbPlaces: number;
  type: 'BUS' | 'MINIBUS' | 'CAR';
}

// Le catalogue des marques et modèles proposés dans les listes déroulantes.
export const MARQUES_VEHICULES: MarqueVehicule[] = [
  {
    nom: 'Mercedes-Benz',
    modeles: ['Sprinter', '207D', '307D', 'Vario', '412D', '508D', 'Vito', 'Citaro', 'Tourismo']
  },
  {
    nom: 'Toyota',
    modeles: ['HiAce', 'Coaster', 'Hilux', 'Land Cruiser', 'Dyna']
  },
  {
    nom: 'Peugeot',
    modeles: ['504', '505', 'Boxer', 'Expert', 'Partner']
  },
  {
    nom: 'Renault',
    modeles: ['Nevada', 'Master', 'Trafic', 'Mascott', 'Kangoo']
  },
  {
    nom: 'King Long',
    modeles: ['Intercity', 'VIP Express', 'Kingo', 'XMQ6129Y', 'XMQ6900']
  },
  {
    nom: 'Yutong',
    modeles: ['ZK6129H', 'Intercity', 'VIP Express', 'ZK6858H', 'ZK6122H']
  },
  {
    nom: 'Tata Motors',
    modeles: ['Senbus', 'LPT 709', 'Starbus', 'Marcopolo', 'Ultra']
  },
  {
    nom: 'Hyundai',
    modeles: ['Universe', 'County', 'H-1', 'Aero Town', 'H350']
  },
  {
    nom: 'Marcopolo',
    modeles: ['Paradiso', 'Viaggio', 'Senior', 'Torino', 'Volare']
  },
  {
    nom: 'Volvo',
    modeles: ['9700', 'B11R', 'B7R', 'B9R', '9900']
  },
  {
    nom: 'Isuzu',
    modeles: ['NPR', 'NQR', 'Journey', 'Forward']
  },
  {
    nom: 'Iveco',
    modeles: ['Daily', 'EuroCargo', 'Magelys']
  }
];

/**
 * Normalise ou retrouve la marque correspondante dans le catalogue.
 */
// Exemple : « MERCEDES » ou « mercedes benz » → « Mercedes-Benz ». Renvoie null si inconnue.
// D'abord une égalité exacte (sans majuscules ni espaces autour), puis des alias fréquents.
export function findMatchingMarque(marque?: string | null): string | null {
  if (!marque) return null;
  const clean = marque.trim().toLowerCase();

  for (const m of MARQUES_VEHICULES) {
    if (m.nom.toLowerCase() === clean) {
      return m.nom;
    }
  }

  // Correspondances partielles ou alias fréquents
  if (clean.includes('mercedes')) return 'Mercedes-Benz';
  if (clean === 'tata' || clean === 'tata motors') return 'Tata Motors';
  if (clean.includes('toyota')) return 'Toyota';
  if (clean.includes('peugeot')) return 'Peugeot';
  if (clean.includes('renault')) return 'Renault';
  if (clean.includes('king long') || clean.includes('kinglong')) return 'King Long';
  if (clean.includes('yutong')) return 'Yutong';
  if (clean.includes('hyundai')) return 'Hyundai';
  if (clean.includes('marcopolo')) return 'Marcopolo';
  if (clean.includes('volvo')) return 'Volvo';
  if (clean.includes('isuzu')) return 'Isuzu';
  if (clean.includes('iveco')) return 'Iveco';

  return null;
}

/**
 * Retrouve le modèle correspondant dans la marque donnée.
 */
// Exemple : marque « Mercedes-Benz », modèle « sprinter 313 » → « Sprinter ».
// Renvoie null si la marque ou le modèle n'est pas dans le catalogue.
export function findMatchingModele(marqueNom: string, modele?: string | null): string | null {
  if (!modele) return null;
  const marque = MARQUES_VEHICULES.find(m => m.nom.toLowerCase() === marqueNom.toLowerCase());
  if (!marque) return null;

  const clean = modele.trim().toLowerCase();
  for (const mod of marque.modeles) {
    if (mod.toLowerCase() === clean) {
      return mod;
    }
  }

  // Correspondance souple (ex: "Sprinter 313" -> "Sprinter", "504 break" -> "504")
  for (const mod of marque.modeles) {
    if (clean.includes(mod.toLowerCase())) {
      return mod;
    }
  }

  return null;
}

/**
 * Suggère le nombre de places et le type adapté au transport interurbain sénégalais.
 */
// Exemple : modèle « HiAce » → { nbPlaces: 15, type: 'MINIBUS' }.
// Ce n'est qu'une proposition : l'utilisateur peut corriger la valeur dans le formulaire.
// Renvoie null si le modèle n'est pas reconnu (rien n'est pré-rempli).
export function getRecommendedSpecs(marque: string, modele: string): VehicleSpecsSuggestion | null {
  const m = modele.toLowerCase();
  
  // Voitures 7 places (504, 505, Nevada)
  if (m.includes('504') || m.includes('505') || m.includes('nevada')) {
    return { nbPlaces: 7, type: 'CAR' };
  }
  // Minibus et fourgons aménagés
  if (m.includes('207d') || m.includes('307d')) {
    return { nbPlaces: 18, type: 'MINIBUS' };
  }
  if (m.includes('sprinter')) {
    return { nbPlaces: 19, type: 'MINIBUS' };
  }
  if (m.includes('hiace')) {
    return { nbPlaces: 15, type: 'MINIBUS' };
  }
  if (m.includes('vario')) {
    return { nbPlaces: 22, type: 'MINIBUS' };
  }
  if (m.includes('coaster') || m.includes('county')) {
    return { nbPlaces: 30, type: 'MINIBUS' };
  }
  if (m.includes('senbus')) {
    return { nbPlaces: 35, type: 'BUS' };
  }
  if (m.includes('zk6129h') || m.includes('vip express') || m.includes('intercity') || m.includes('paradiso') || m.includes('9700') || m.includes('b11r')) {
    return { nbPlaces: 55, type: 'BUS' };
  }
  if (m.includes('master') || m.includes('trafic') || m.includes('boxer') || m.includes('h-1') || m.includes('h350')) {
    return { nbPlaces: 14, type: 'MINIBUS' };
  }

  return null;
}
