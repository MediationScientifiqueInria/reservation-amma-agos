# Réservations AMMA — Inria Grenoble

Application de réservation des créneaux de massage AMMA à Inria Grenoble.
Le site public et l'administration sont générés avec MkDocs Material. Les
créneaux, réservations et comptes administrateurs sont gérés avec Supabase.

## Fonctionnalités

- Affichage des sessions et des créneaux disponibles
- Réservation réservée aux adresses `@inria.fr`
- Confirmation obligatoire par e-mail avant attribution du créneau
- Réservation atomique pour éviter qu'un créneau soit attribué deux fois
- Lien individuel d'annulation
- E-mails de confirmation et d'annulation via une Supabase Edge Function
- Interface d'administration protégée à l'adresse `/admin/`
- Choix d'une session avant l'affichage de ses rendez-vous
- Sessions passées regroupées dans un historique repliable
- Ajout, modification, déplacement et annulation d'un rendez-vous sans SQL
- Création, modification, masquage et suppression de sessions
- Aucune donnée nominative exposée aux visiteurs

## Technologies

- Python 3.11 ou version ultérieure
- MkDocs et MkDocs Material
- JavaScript sans framework côté navigateur
- Supabase : PostgreSQL, Auth et Edge Functions
- GitHub Pages pour l'hébergement

## Lancer le projet en local

### 1. Récupérer le dépôt

```bash
git clone https://github.com/MediationScientifiqueInria/reservation-amma-agos.git
cd reservation-amma-agos
```

### 2. Créer un environnement Python

Sous macOS ou Linux :

```bash
python3 -m venv .venv
source .venv/bin/activate
```

Sous Windows PowerShell :

```powershell
py -m venv .venv
.venv\Scripts\Activate.ps1
```

### 3. Installer les dépendances

```bash
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

### 4. Démarrer le serveur de développement

```bash
mkdocs serve
```

Ouvrir ensuite :

- Site public : <http://127.0.0.1:8000/>
- Administration : <http://127.0.0.1:8000/admin/>
- Gestion des sessions : <http://127.0.0.1:8000/admin/sessions/>

MkDocs recharge automatiquement la page après une modification dans `docs/`,
`mkdocs.yml` ou les fichiers CSS et JavaScript.

> **Attention :** la configuration actuellement présente dans
> `docs/javascripts/amma.js` et `docs/javascripts/amma-admin.js` pointe vers le
> projet Supabase utilisé par le site. Une réservation ou une action admin
> effectuée depuis le serveur local peut donc modifier les vraies données.
> Utiliser un projet Supabase de développement pour les tests fonctionnels.

## Commandes utiles

```bash
# Lancer le site localement
mkdocs serve

# Construire le site comme le fera GitHub Actions
mkdocs build --clean

# Vérifier la syntaxe du JavaScript d'administration
node --check docs/javascripts/amma-admin.js
```

Le résultat de la construction est placé dans `site/`. Ce dossier est généré et
ne doit pas être ajouté à Git.

## Structure du dépôt

```text
.
├── docs/
│   ├── index.md                      # Page publique de réservation
│   ├── admin/
│   │   ├── index.md                  # Gestion des rendez-vous
│   │   └── sessions.md               # Gestion des sessions
│   ├── javascripts/
│   │   ├── amma.js                   # Réservation publique
│   │   └── amma-admin.js             # Administration
│   └── stylesheets/amma.css          # Styles publics et admin
├── supabase/
│   ├── amma.sql                      # Schéma, droits et fonctions PostgreSQL
│   └── functions/send-email/index.ts # Edge Function d'envoi des e-mails
├── .github/workflows/
│   ├── deploy.yml                    # Déploiement GitHub Pages
│   └── supabase-keepalive.yml        # Activité quotidienne Supabase
├── mkdocs.yml
└── requirements.txt
```

## Configurer Supabase

### Créer ou mettre à jour la base

Dans le dashboard Supabase, ouvrir **SQL Editor**, créer une nouvelle requête,
copier le contenu de `supabase/amma.sql`, puis l'exécuter.

Le script peut être relancé après une mise à jour du projet. Il utilise des
instructions idempotentes pour conserver les réservations existantes tout en
mettant à jour les fonctions et les permissions.

Il crée notamment :

- `amma_slots` : dates, horaires, visibilité et disponibilité ;
- `amma_booking_requests` : demandes en attente de confirmation ;
- `amma_bookings` : réservations confirmées et données des participants ;
- `amma_cancellations` : annulations utilisées pour les notifications ;
- `amma_admins` : adresses autorisées à accéder à l'administration ;
- les fonctions publiques de confirmation et d'annulation ;
- les fonctions d'administration sécurisées.

Les fonctions d'administration vérifient systématiquement que l'utilisateur
connecté figure dans `amma_admins`. Le navigateur ne possède aucun accès direct
aux tables contenant les noms et les adresses e-mail.

### Connecter un autre projet Supabase

Pour utiliser un projet de développement ou déployer un fork, remplacer l'URL
et la clé publishable dans :

- `docs/javascripts/amma.js` ;
- `docs/javascripts/amma-admin.js`.

Exemple :

```js
const SUPABASE_URL = "https://VOTRE-PROJET.supabase.co";
const SUPABASE_ANON_KEY = "VOTRE_CLE_PUBLISHABLE";
```

La clé publishable, historiquement appelée clé `anon`, est conçue pour être
présente dans le navigateur. Ne jamais placer une clé `service_role`, une clé
secrète Supabase ou un mot de passe SMTP dans `docs/`.

## Configurer l'envoi des e-mails

L'Edge Function se trouve dans `supabase/functions/send-email/index.ts`. La CLI
Supabase est nécessaire pour configurer ses secrets et la déployer.

```bash
supabase login
supabase link --project-ref VOTRE_PROJECT_REF
```

Configurer les secrets SMTP :

```bash
supabase secrets set SMTP_HOST=smtp.gmail.com
supabase secrets set SMTP_PORT=587
supabase secrets set SMTP_SECURE=false
supabase secrets set SMTP_USER=adresse@gmail.com
supabase secrets set SMTP_PASS=mot_de_passe_application
supabase secrets set SMTP_FROM=adresse@gmail.com
supabase secrets set SMTP_SENDER_NAME="AMMA Inria Grenoble"
supabase secrets set SMTP_BCC=adresse.copie@example.com
```

`SMTP_BCC` est optionnel. Déployer ensuite la fonction :

```bash
supabase functions deploy send-email --no-verify-jwt
```

Les mots de passe et secrets locaux des fonctions sont ignorés par Git via
`supabase/functions/.env*`.

## Activer un compte administrateur

1. Dans Supabase, ouvrir **Authentication → Users** et créer ou inviter le
   compte.
2. Dans **SQL Editor**, autoriser son adresse :

```sql
insert into public.amma_admins (email)
values (lower('prenom.nom@inria.fr'))
on conflict (email) do nothing;
```

L'administrateur peut ensuite se connecter sur `/admin/` avec son adresse et
son mot de passe Supabase.

### Gestion des rendez-vous

Depuis `/admin/` :

1. choisir une session ;
2. consulter uniquement les créneaux de cette session ;
3. ajouter un rendez-vous sur un créneau libre ;
4. modifier les coordonnées ou déplacer un rendez-vous ;
5. annuler un rendez-vous et prévenir la personne par e-mail.

La session du jour et les sessions à venir sont affichées directement. Les
sessions passées restent consultables dans le volet **Historique des sessions**.

Les demandes de confirmation devenues incompatibles avec une action admin sont
expirées afin qu'un ancien lien ne puisse pas reprendre un créneau.

### Gestion des sessions

Depuis `/admin/sessions/`, un administrateur peut créer une session complète,
changer sa date, la masquer ou la supprimer. Chaque session contient les cinq
créneaux habituels.

Une session contenant des réservations ou des demandes de confirmation actives
ne peut pas être déplacée ou supprimée.

## Déploiement

Le workflow `.github/workflows/deploy.yml` construit et publie le site sur
GitHub Pages à chaque push sur la branche `main`.

Avant de pousser :

```bash
mkdocs build --clean
node --check docs/javascripts/amma-admin.js
```

Créer une branche et pousser la modification :

```bash
git switch -c ma-modification
git add .
git commit -m "Description de la modification"
git push -u origin ma-modification
```

Créer ensuite une pull request vers `main`. Le déploiement démarre lorsque la
pull request est fusionnée sur `main`.

Le déploiement est également déclenchable manuellement depuis
**GitHub → Actions → Deploy MkDocs to GitHub Pages → Run workflow**.

Pour un nouveau dépôt, vérifier dans **Settings → Pages** que la source de
publication est configurée sur **GitHub Actions**.

## Maintien du projet Supabase actif

Le workflow `.github/workflows/supabase-keepalive.yml` effectue quotidiennement
une lecture légère de `amma_slots`. Il peut être testé manuellement depuis
**GitHub → Actions → Keep Supabase project active → Run workflow**.

Cette activité réduit le risque de mise en pause d'un petit projet Supabase
Free, sans constituer une garantie équivalente à une offre payante.

## Résolution des problèmes courants

### `mkdocs: command not found`

Activer l'environnement virtuel puis réinstaller les dépendances :

```bash
source .venv/bin/activate
python -m pip install -r requirements.txt
```

### L'administration affiche « Action impossible »

Vérifier que :

- `supabase/amma.sql` a été exécuté dans le bon projet ;
- le compte existe dans **Authentication → Users** ;
- son adresse en minuscules existe dans `public.amma_admins` ;
- `amma-admin.js` utilise l'URL et la clé publishable du même projet.

### Les rendez-vous fonctionnent mais aucun e-mail n'arrive

Vérifier les secrets SMTP et les logs de la fonction dans
**Supabase → Edge Functions → send-email → Logs**. Vérifier également le dossier
des courriers indésirables et la valeur de `SMTP_FROM`.

### Un changement JavaScript ou CSS n'apparaît pas

Forcer le rechargement du navigateur, puis vérifier que `mkdocs serve` a bien
reconstruit le site. En production, attendre la fin du workflow GitHub Pages.
