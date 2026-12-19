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

Pour `--sell`, les lignes qui partagent le même `transaction_id` sont dédupliquées
en une seule vente. Pour un article empilable, la quantité est calculée avec le
TT de la transaction divisé par le TT unitaire catalogue (`item.economy.tt`) ;
la quantité répétée dans le CSV est ignorée. TT, frais et TTC sont conservés une
seule fois. Le propriétaire, l’article, les dates, les montants et le statut
doivent être identiques sur toutes les lignes de la transaction ; sinon
l’import complet est annulé avant toute écriture. Ce regroupement ne rend pas
une seconde exécution idempotente : relancer la commande réimporte les
transactions.

## Importer les sessions de minage

Les lots utilisés par les consommations doivent exister dans la base. Pour l’export
`session_lines.csv`, les achats correspondants figurent dans `transactions.csv`.
Une fois ces achats importés, lance la commande suivante dans le conteneur API.

```bash
python /app/local-trade-import/import_mining_sessions.py /app/local-trade-import/session_lines.csv
```

Le script ouvre chaque session, ajoute les consommations avec leur `lot_id` et leur
decay, ajoute une seule ligne par article produit, puis enregistre la date de
clôture du CSV. Le `lot_id` des lignes produites est ignoré. Les quantités en stock
et le TT restant des outils ne sont pas modifiés par l’import.
