# Note pour Ahmed — vrai backend branché (B4 à B7)

Salut Ahmed,

Les routes qui manquaient dans `docs/API.md` sont maintenant implémentées dans `backend/`, et le frontend
utilise le vrai backend (`useMockApi: false`). **Je n'ai pas touché à la partie conseiller IA** (`src/agent/`,
`agent.*`). `docs/API.md` n'a pas changé.

## Ce qui a été ajouté

| Étape | Routes | Fichiers |
|---|---|---|
| B4 | `POST /recommendations` | `schemas/`, `services/`, `controllers/`, `routes/recommendation.*` |
| B5 | `POST /contact` | `contact.*` |
| B6 | `GET/PUT /users/me`, `PUT /users/me/password`, `GET /rentals/me`, `POST /rentals`, `PATCH /rentals/:id/cancel` | `user.*`, `rental.*` |
| B7 | toutes les routes `/admin/*` (stats, GPU, utilisateurs, locations, messages) | `admin.*` |

- J'ai suivi tes conventions : contrôleurs fins, `AppError`, `validateBody/Query/Params`, sérialiseurs dans `utils/serializers.ts`.
- `POST /rentals` verrouille la ligne du GPU (`SELECT … FOR UPDATE`) pendant la transaction : deux réservations
  simultanées ne peuvent pas dépasser le stock.
- Nouveaux tests : `tests/rentals.test.ts`, `tests/users.test.ts`, `tests/admin.test.ts` (dates en 2099 comme les tiens, nettoyage à la fin).
- `tests/auth.test.ts` : le test « lets an ADMIN through » attend maintenant `200` au lieu de `404`, car `/admin/stats` existe.

## Le seed a changé (`prisma/seed.ts`)

Le bloc des 7 GPU est **inchangé**. Après les GPU, le seed crée maintenant :

- **2 admins** : Adem YOUSSFI (`ADMIN_EMAIL`) et toi (`ADMIN2_EMAIL`) ;
- **30 clients fictifs** en `@example.com`, dont 2 bloqués (mot de passe commun : `DEMO_USER_PASSWORD`) ;
- environ **150 locations** sur les 6 derniers mois, sans jamais dépasser le stock d'un GPU ;
- **12 messages** de contact.

Le seed est déterministe et peut être relancé sans créer de doublons.

## À faire de ton côté

1. Récupère le travail :
   ```bash
   git pull --rebase origin main
   cd backend
   npm install
   ```
2. Mets à jour ton `backend/.env` (voir `backend/.env.example`) :
   ```env
   ADMIN_EMAIL="adem.youssfi@teramind.local"
   ADMIN_PASSWORD="choisis-un-mot-de-passe"
   ADMIN2_EMAIL="ahmed.hedhili@teramind.local"
   ADMIN2_PASSWORD="choisis-un-mot-de-passe"
   DEMO_USER_PASSWORD="DemoUser2026!"
   ```
   Ces variables sont déclarées dans `src/config/env.ts` (`ADMIN2_*` optionnels, `DEMO_USER_PASSWORD` avec une valeur par défaut).
3. Remplis la base :
   ```bash
   docker compose up -d
   npx prisma migrate deploy
   npx prisma db seed
   npm test
   ```
   L'ancien compte `admin@neurogrid.dev`, s'il existe dans ta base, reste admin. Tu peux le supprimer ou le garder.

## Un point à corriger dans la partie IA (je n'y ai pas touché)

`tests/rankConfigs.test.ts` échoue quand on lance `npm test` (4 tests) avec
`Environment variable not found: DATABASE_URL` : ce fichier n'importe ni `src/config/env` ni `dotenv`.
Ça passe dès que la variable est chargée. Il suffit d'ajouter en haut du fichier :

```ts
import 'dotenv/config';
```

Tu peux supprimer cette note une fois lue.

Adem
