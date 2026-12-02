# Correction des 3 problèmes de sécurité Zandoo

## Diagnostic confirmé

- La protection contre les mots de passe déjà divulgués est actuellement désactivée.
- La règle `Published product images are readable` autorise la lecture d’une photo dès qu’un produit la référence, sans vérifier que le produit et sa boutique sont actifs.
- Les liens signés de l’accueil restent valables jusqu’à six heures, même après Masquer ou Supprimer.
- La règle d’envoi est déjà correctement limitée aux vendeurs connectés ayant une boutique approuvée et à leur propre dossier ; elle sera conservée.

## Corrections prévues

### 1. Mots de passe divulgués

- Activer **Leaked password protection** dans les réglages Supabase Auth.
- Détecter spécifiquement l’erreur Supabase `weak_password` avec la raison `pwned` lors de l’inscription, de la réinitialisation et du changement de mot de passe dans Paramètres.
- Afficher exactement : **« Ce mot de passe est trop faible, choisissez un autre mot de passe plus sécurisé. »**
- Conserver les autres messages d’erreur, notamment celui d’un ancien mot de passe incorrect.

**Action nécessaire de votre part :** ce réglage du Supabase externe n’est pas modifiable avec les outils du projet. Je vous indiquerai le réglage exact à activer dans Supabase. Supabase indique que cette protection nécessite un projet sur le **plan Pro** ; si le projet est gratuit, Supabase pourra demander une mise à niveau.

### 2. Photos des produits masqués ou supprimés

- Remplacer les liens signés publics de six heures par une adresse d’image liée à l’identifiant du produit.
- À chaque affichage, vérifier côté serveur que :
  - le produit existe et est **Publié** ;
  - sa boutique est active ;
  - la photo demandée est bien celle enregistrée sur ce produit.
- Renvoyer l’image uniquement si ces conditions sont remplies ; sinon répondre **404**, sans révéler le chemin du fichier.
- Empêcher la mise en cache durable afin que Masquer, Supprimer ou suspendre la boutique ferme aussi les anciennes adresses déjà distribuées.
- Dans l’Espace Vendeur, conserver les liens privés permettant au propriétaire de voir les photos de ses propres produits, même masqués.

### 3. Règle de stockage `product-images`

Une migration remplacera uniquement la règle de lecture, sans toucher aux données :

- retirer la règle publique actuelle ;
- autoriser la lecture directe uniquement au vendeur connecté dans son propre dossier ;
- conserver l’envoi réservé aux vendeurs approuvés dans leur propre dossier ;
- conserver la suppression par le vendeur de ses propres fichiers ;
- ne donner aucun accès anonyme direct au bucket, aucune liste publique des fichiers et aucun téléchargement groupé.

Les photos des produits Publiés passeront exclusivement par le contrôle serveur ci-dessus et continueront à s’afficher individuellement sur l’accueil, dans la Recherche et le Scanner Photo.

## Vérifications

- Ajouter des tests pour la reconnaissance `pwned`, le message français exact et la non-confusion avec les autres erreurs de mot de passe.
- Tester les règles de stockage dans une transaction annulée : visiteur bloqué, vendeur autorisé dans son dossier, accès au dossier d’un autre vendeur refusé, sans laisser de données de test.
- Vérifier qu’une image publiée répond correctement et qu’un produit inexistant, masqué ou supprimé ne fournit plus d’image.
- Contrôler sur téléphone et ordinateur : photos visibles sur l’accueil, Recherche et Scanner Photo inchangés.
- Vérifier le parcours vendeur d’ajout avec photo et Masquer / Publier. Si la connexion automatisée reste indisponible avec ce Supabase externe, je signalerai explicitement le dernier essai à faire avec votre compte plutôt que de le déclarer testé.
- Relancer le contrôle de sécurité et marquer les alertes résolues seulement après vérification.

## Détails techniques

- `src/lib/passwords.ts` et `src/lib/passwords.test.ts` : détection partagée des mots de passe divulgués et tests.
- `src/routes/auth.tsx`, `src/routes/reset-password.tsx`, `src/routes/_authenticated/parametres.tsx` : message utilisateur commun.
- `src/lib/products.functions.ts` : adresses d’images contrôlées par produit, sans liens signés publics.
- Nouvelle route `src/routes/api/public/product-image/$id.ts` : UUID validé, statut Publié et boutique active vérifiés, lecture privée côté serveur, réponse sans cache.
- Migration Supabase limitée aux politiques `storage.objects` ; aucune table, colonne, ligne ou image existante supprimée.
- Premium 22 000 CDF, Contacts, Commandes, Favoris, Boutique Pro, Stats, Vérifié, Avis, Signalement, Stock et les autres fonctions validées ne seront pas modifiés.
