// Enregistrement des données. Deux magasins avec les mêmes fonctions :
// l'un dans Firebase (partagé), l'autre dans le navigateur (mode essai).
import { COLLECTIONS } from './logique.js';

const HISTORIQUE = 'historique';
const MAX_JOURNAL = 40;
const LOT = 200; // une écriture + une ligne de journal par élément, sous la limite de 500

const nouvelId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`.replace('.', ''));
const sansId = ({ id, ...reste }) => reste;
const propre = (o) => JSON.parse(JSON.stringify(o));

/** Une opération : { col, id, donnees } ; donnees null supprime. */
function entree(op, avant, par) {
  return { col: op.col, id: op.id, avant: avant ?? null, apres: op.donnees ?? null, par: par || '', le: Date.now() };
}

export async function ouvrirMagasin(config) {
  return config.firebase ? magasinFirebase(config) : magasinLocal();
}

function magasinLocal(cle = 'bonitamari-essai') {
  let etat = { donnees: {}, journal: [] };
  try {
    etat = JSON.parse(localStorage.getItem(cle)) ?? etat;
  } catch { /* stockage indisponible : on travaille en mémoire */ }
  let prevenir = () => {};
  const donnees = () => Object.fromEntries(COLLECTIONS.map((c) => [c, Object.values(etat.donnees[c] ?? {})]));
  const garder = () => {
    try {
      localStorage.setItem(cle, JSON.stringify(etat));
    } catch { /* idem */ }
    prevenir(propre(donnees()), etat.journal);
  };
  return {
    partage: false,
    suivreConnexion: (f) => f(true),
    connecter: async () => {},
    deconnecter: async () => {},
    ecouter(f) {
      prevenir = f;
      f(propre(donnees()), etat.journal);
    },
    async ecrire(operations, par) {
      for (const op of operations) {
        const col = (etat.donnees[op.col] ??= {});
        etat.journal.unshift({ cle: nouvelId(), ...entree(op, col[op.id], par) });
        if (op.donnees) col[op.id] = { ...propre(op.donnees), id: op.id };
        else delete col[op.id];
      }
      etat.journal.length = Math.min(etat.journal.length, MAX_JOURNAL);
      garder();
    },
  };
}

async function magasinFirebase({ firebase, base = '(default)', compteTroupe, emulateur }) {
  const fb = await import('./firebase.js');
  const app = fb.initializeApp(firebase);
  const session = fb.getAuth(app);
  // Garde une copie sur l'appareil : le site reste lisible en coulisses sans réseau.
  const db = fb.initializeFirestore(app, {
    localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }),
  }, base);
  if (emulateur) {
    fb.connectAuthEmulator(session, emulateur.auth, { disableWarnings: true });
    fb.connectFirestoreEmulator(db, emulateur.hote, emulateur.port);
  }
  const donnees = {};
  let journal = [];
  let arrets = [];
  return {
    partage: true,
    suivreConnexion: (f) => fb.onAuthStateChanged(session, (u) => {
      if (!u) arrets.splice(0).forEach((stop) => stop());
      f(Boolean(u));
    }),
    connecter: (motDePasse) => fb.signInWithEmailAndPassword(session, compteTroupe, motDePasse),
    async deconnecter() {
      arrets.splice(0).forEach((stop) => stop());
      await fb.signOut(session);
      // Efface la copie locale : l'appareil n'est peut-être pas personnel.
      await fb.terminate(db);
      await fb.clearIndexedDbPersistence(db).catch(() => {});
      location.reload();
    },
    ecouter(f, erreur) {
      arrets.splice(0).forEach((stop) => stop());
      for (const c of COLLECTIONS) delete donnees[c];
      const pret = () => COLLECTIONS.every((c) => donnees[c]) && f(donnees, journal);
      arrets = COLLECTIONS.map((c) => fb.onSnapshot(fb.collection(db, c), (s) => {
        donnees[c] = s.docs.map((d) => ({ ...d.data(), id: d.id }));
        pret();
      }, erreur));
      const recents = fb.query(fb.collection(db, HISTORIQUE), fb.orderBy('le', 'desc'), fb.limit(MAX_JOURNAL));
      arrets.push(fb.onSnapshot(recents, (s) => {
        journal = s.docs.map((d) => ({ ...d.data(), cle: d.id }));
        pret();
      }, erreur));
    },
    async ecrire(operations, par) {
      const envois = [];
      for (let i = 0; i < operations.length; i += LOT) {
        const lot = fb.writeBatch(db);
        for (const op of operations.slice(i, i + LOT)) {
          const avant = donnees[op.col]?.find((d) => d.id === op.id);
          const ref = fb.doc(db, op.col, op.id);
          if (op.donnees) lot.set(ref, propre(sansId(op.donnees)));
          else lot.delete(ref);
          lot.set(fb.doc(db, HISTORIQUE, nouvelId()), propre(entree(op, avant, par)));
        }
        envois.push(lot.commit());
      }
      // Sans réseau, Firebase garde l'écriture et l'envoie plus tard : ne pas bloquer.
      const tout = Promise.all(envois).then(() => 'envoye');
      tout.catch(() => {});
      return Promise.race([tout, new Promise((f) => setTimeout(f, 5000, 'attente'))]);
    },
  };
}

export { nouvelId };
