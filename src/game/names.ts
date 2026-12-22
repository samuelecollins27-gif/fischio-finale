import type { LeagueId, MajorId } from './leagues'
import world from '../data/world.json'

type Pool = { first: string[]; last: string[] }

export const NAMES: Record<MajorId | 'INT', Pool> = {
  ITA: {
    first: ['Luca', 'Marco', 'Matteo', 'Andrea', 'Davide', 'Simone', 'Federico', 'Alessio', 'Lorenzo', 'Riccardo', 'Gabriele', 'Tommaso', 'Nicolò', 'Edoardo', 'Filippo', 'Pietro', 'Giacomo', 'Stefano', 'Daniele', 'Mattia', 'Samuele', 'Christian', 'Manuel', 'Emanuele', 'Diego'],
    last: ['Rossetti', 'Bianchini', 'Ferraro', 'Colombo', 'Ricci', 'Marino', 'Greco', 'Galli', 'Conti', 'De Luca', 'Mancini', 'Costa', 'Giordano', 'Rizzo', 'Lombardi', 'Moretti', 'Barbieri', 'Fontana', 'Santoro', 'Mariani', 'Rinaldi', 'Caruso', 'Gatti', 'Pellegrini', 'Palumbo', 'Sanna', 'Fabbri', 'Monti', 'Valentini', 'Serra', 'Leone', 'Longo', 'Gentile', 'Martinelli', 'Vitale', 'Testa', 'Cattaneo', 'Silvestri', 'Neri', 'Benedetti', 'Farina', 'Bellini', 'Basile', 'Riva', 'Donati', 'Piras'],
  },
  ENG: {
    first: ['Jack', 'Harry', 'James', 'Oliver', 'George', 'Charlie', 'Thomas', 'Alfie', 'Jacob', 'Ben', 'Callum', 'Ryan', 'Jordan', 'Liam', 'Mason', 'Reece', 'Tyler', 'Kyle', 'Luke', 'Joe', 'Sam', 'Lewis', 'Connor', 'Danny', 'Marcus'],
    last: ['Walker', 'Bennett', 'Clarke', 'Hughes', 'Turner', 'Hill', 'Cooper', 'Ward', 'Morris', 'Wright', 'Harris', 'Robinson', 'Wood', 'Thompson', 'Hall', 'Green', 'Baker', 'Shaw', 'Lloyd', 'Barnes', 'Fletcher', 'Holmes', 'Mills', 'Palmer', 'Webb', 'Kelly', 'Parker', 'Murray', 'Stone', 'Carter', 'Graham', 'Hayes', 'Bailey', 'Foster', 'Burton', 'Chambers', 'Doyle', 'Owen', 'Rhodes', 'Spencer'],
  },
  ESP: {
    first: ['Pablo', 'Álvaro', 'Sergio', 'Javier', 'Daniel', 'Adrián', 'Iván', 'Raúl', 'Marcos', 'Hugo', 'Mario', 'Rubén', 'Iker', 'Unai', 'Aitor', 'Jorge', 'Carlos', 'Diego', 'Fermín', 'Gonzalo', 'Nico', 'Óscar', 'Alejandro', 'Víctor', 'Miguel'],
    last: ['García', 'Martínez', 'López', 'Sánchez', 'Pérez', 'Gómez', 'Martín', 'Jiménez', 'Ruiz', 'Hernández', 'Díaz', 'Moreno', 'Muñoz', 'Álvarez', 'Romero', 'Navarro', 'Torres', 'Domínguez', 'Gil', 'Vázquez', 'Serrano', 'Ramos', 'Blanco', 'Molina', 'Castro', 'Ortega', 'Delgado', 'Morales', 'Ortiz', 'Iglesias', 'Garrido', 'Cortés', 'Lozano', 'Cano', 'Prieto', 'Méndez', 'Calvo', 'Vidal', 'Herrera', 'Peña'],
  },
  GER: {
    first: ['Lukas', 'Leon', 'Finn', 'Jonas', 'Tim', 'Felix', 'Niklas', 'Jan', 'Paul', 'Max', 'Moritz', 'Florian', 'Tobias', 'Kevin', 'Julian', 'Simon', 'Marvin', 'Dennis', 'Nico', 'Jannik', 'Kai', 'Lars', 'Robin', 'Erik', 'Malte'],
    last: ['Müller', 'Schmidt', 'Schneider', 'Fischer', 'Weber', 'Meyer', 'Wagner', 'Becker', 'Schulz', 'Hoffmann', 'Koch', 'Richter', 'Klein', 'Wolf', 'Schröder', 'Neumann', 'Schwarz', 'Zimmermann', 'Braun', 'Krüger', 'Hartmann', 'Lange', 'Werner', 'Krause', 'Lehmann', 'Köhler', 'Maier', 'Herrmann', 'Walter', 'König', 'Mayer', 'Huber', 'Kaiser', 'Fuchs', 'Peters', 'Lang', 'Scholz', 'Möller', 'Weiß', 'Jung'],
  },
  FRA: {
    first: ['Lucas', 'Hugo', 'Théo', 'Louis', 'Nathan', 'Enzo', 'Mathis', 'Jules', 'Maxime', 'Antoine', 'Clément', 'Bastien', 'Kylian', 'Rayan', 'Yanis', 'Adrien', 'Florian', 'Romain', 'Quentin', 'Benjamin', 'Malo', 'Baptiste', 'Corentin', 'Damien', 'Victor'],
    last: ['Martin', 'Bernard', 'Dubois', 'Thomas', 'Robert', 'Richard', 'Petit', 'Durand', 'Leroy', 'Moreau', 'Simon', 'Laurent', 'Lefebvre', 'Michel', 'Garcia', 'David', 'Bertrand', 'Roux', 'Vincent', 'Fournier', 'Morel', 'Girard', 'André', 'Mercier', 'Dupont', 'Lambert', 'Bonnet', 'François', 'Martinez', 'Legrand', 'Garnier', 'Faure', 'Rousseau', 'Blanc', 'Guerin', 'Muller', 'Henry', 'Roussel', 'Nicolas', 'Perrin'],
  },
  INT: {
    first: ['Kofi', 'Youssef', 'Mateus', 'Joao', 'Luka', 'Ivan', 'Tiago', 'Rafael', 'Erik', 'Jonas', 'Milan', 'Sami', 'Viktor', 'Elias', 'Noah', 'Amadou', 'Ibrahim', 'Moussa', 'Bruno', 'Santiago', 'Federico', 'Kenji', 'Takumi', 'Arda', 'Kerem'],
    last: ['Ndiaye', 'Okafor', 'Haddad', 'Novak', 'Kovač', 'Lindqvist', 'Moreira', 'Santos', 'Jansen', 'Petrov', 'Mendes', 'Diallo', 'Berg', 'Horvat', 'Sørensen', 'Traoré', 'Camara', 'Mensah', 'Silva', 'Ferreira', 'Van Dijkman', 'De Vries', 'Nowak', 'Kowalski', 'Yilmaz', 'Suzuki', 'Tanaka', 'Rodríguez', 'Fernández', 'Kamara', 'Mbeki', 'Osei', 'Hansen', 'Nielsen', 'Popescu'],
  },
}

const derived = new Map<LeagueId, Pool>()
/** Names for made-up youngsters: the big leagues have a list, elsewhere the real players' names get mixed. */
export function namesFor(league: LeagueId): Pool {
  if (league in NAMES) return NAMES[league as MajorId]
  let pool = derived.get(league)
  if (!pool) {
    pool = { first: [], last: [] }
    for (const c of (world as unknown as { clubs: { league: LeagueId; players: [string, ...unknown[]][] }[] }).clubs) {
      if (c.league !== league) continue
      for (const [name] of c.players) {
        const i = name.indexOf(' ')
        if (i > 0) { pool.first.push(name.slice(0, i)); pool.last.push(name.slice(i + 1)) }
      }
    }
    if (!pool.first.length) pool = NAMES.INT
    derived.set(league, pool)
  }
  return pool
}
