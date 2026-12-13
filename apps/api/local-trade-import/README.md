# Import local des transactions

L’import doit s’exécuter dans le conteneur `api` du stack Docker de développement. Depuis la racine du dépôt, démarre PostgreSQL et l’API si nécessaire :

```bash
docker compose -f docker/dev/compose.yaml --env-file docker/dev/.env up -d postgres api
```

Ouvre ensuite un shell dans le conteneur :

```bash
docker compose -f docker/dev/compose.yaml --env-file docker/dev/.env exec api sh
```

Dans le conteneur, importe les achats en premier, puis les ventes. Le fichier du dépôt est monté sous `/app/local-trade-import/transactions.csv` :

```bash
python /app/local-trade-import/import_trades.py --buy /app/local-trade-import/transactions.csv
python /app/local-trade-import/import_trades.py --sell /app/local-trade-import/transactions.csv
```

Il faut obligatoirement choisir `--buy` ou `--sell` pour chaque exécution. Le script vérifie que la base cible est bien le PostgreSQL Docker de développement.
