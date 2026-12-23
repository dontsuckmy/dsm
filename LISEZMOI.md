# DSM Drop

## 1. Application Discord
1. https://discord.com/developers/applications > New Application.
2. OAuth2 : copie le Client ID et le Client Secret.
3. OAuth2 > Redirects : ajoute `http://localhost:3000/auth/callback` (puis `https://ton-domaine/auth/callback` en ligne).

## 2. Lancer sur ton PC
Installe Node.js 22 ou plus. Copie `.env.example` en `.env`, remplis-le, puis :

    npm install
    npm start

Ouvre http://localhost:3000 et connecte-toi : ton ID est déjà propriétaire.

## 3. Mettre en ligne (pour que tout le monde y accède)
- VPS (conseillé pour les gros fichiers) : copie le dossier, `npm install`, lance avec `pm2 start npm --name dsm -- start`, et mets un reverse proxy HTTPS (Caddy est le plus simple).
- Hébergeur type Railway ou Render : ajoute un disque persistant et mets `DATA_DIR` dessus, sinon les fichiers disparaissent au redéploiement.
- Mets `BASE_URL=https://ton-domaine`.

Taille maximale par fichier : 500 Mo (modifiable dans server.js). Sauvegarde le dossier `data` régulièrement.
