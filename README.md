# Ivoire Car Wash Pro — Gestion Station de Lavage Auto (Côte d'Ivoire / FCFA)

Application web complète, moderne et responsive (Mobile / Tablette First) pour la gestion quotidienne d'une station de lavage auto en Côte d'Ivoire.

## Stack technique
- **Frontend & Backend :** Next.js (App Router), TypeScript, Tailwind CSS
- **Base de données & ORM :** PostgreSQL avec Prisma ORM
- **Devise & Fuseau horaire :** FCFA (`Africa/Abidjan`, UTC+0), interface 100 % en français

## Installation & Démarrage
1. Copier `.env.example` vers `.env` et renseigner `DATABASE_URL`.
2. Installer les dépendances :
   ```bash
   npm install
   ```
3. Démarrer une base PostgreSQL locale (ou utiliser votre instance PostgreSQL / Neon) :
   ```bash
   npx prisma dev -d -n carwash_ci
   ```
4. Générer le client Prisma, pousser le schéma et charger les données de démonstration :
   ```bash
   npx prisma generate
   npx prisma db push
   npx tsx prisma/seed.ts
   ```
5. Lancer le serveur de développement :
   ```bash
   npm run dev
   ```
   Ouvrir [http://localhost:3006](http://localhost:3006) dans votre navigateur.

## Comptes de démonstration
- **Propriétaire (ADMIN) :** `admin@carwash.ci` / `admin123`
- **Caissier / Gérant de piste (CAISSIER) :** `caisse@carwash.ci` / `caisse123`
